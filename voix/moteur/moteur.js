/* Mon rythme : fabrique les sons des fiches sur l'appareil du parent (moteur Supertonic 3, voir LICENCES.txt).
   Tourne à part de l'écran (« worker »). Les gros fichiers ne sont pas sur le site : un parent choisit « moteur-voix.zip » dans l'appli, qui les
   range sur l'appareil (cache « voix-moteur-1 »). */
importScripts('ort.js', 'lame.js');
ort.env.wasm.numThreads = 1; { const u = function (f) { return new URL(f, self.location.href).href; }; ort.env.wasm.wasmPaths = { mjs: u('ort-lien.js'), wasm: u('ort-calcul.wasm') }; }
const CALCUL = 14848852;
const CACHE = 'voix-moteur-1', PARTS = { duration_predictor: [3700147], text_encoder: [20971520, 15444630], vector_estimator: [20971520, 20971520, 20971520, 15486273], vocoder: [20971520, 5019553] };
const SR = 44100, BLOC = 512 * 6, DIM = 24 * 6, PASSES = 10, V = { h: 0, f: 1 };
let S = null, lettres, voix, fait = 0; const TOTAL = Object.keys(PARTS).reduce(function (n, k) { return n + PARTS[k].reduce(function (a, b) { return a + b; }, 0); }, 14848852);
async function morceau(f, taille) {
  let b = null;
  if (taille) {   /* gros fichier : seulement depuis l'appareil */
    const r = await (await caches.open(CACHE)).match(f); if (r) b = new Uint8Array(await r.arrayBuffer()); if (!b || b.length !== taille) throw new Error('moteur absent : ' + f);
    fait += taille; postMessage({ ev: 'octets', fait: fait, total: TOTAL });
  } else { const r = await fetch(f); if (!r.ok) throw new Error('fichier ' + f + ' : ' + r.status); b = new Uint8Array(await r.arrayBuffer()); }
  return b;
}
async function charger() {
  if (S) return; fait = 0; const s = {}; ort.env.wasm.wasmBinary = (await morceau('ort-calcul.wasm', CALCUL)).buffer;
  lettres = new Int32Array((await morceau('lettres.bin')).slice().buffer); voix = new Float32Array((await morceau('voix.bin')).slice().buffer);
  for (const k of Object.keys(PARTS)) {
    let tout = new Uint8Array(PARTS[k].reduce(function (a, b) { return a + b; }, 0)), o = 0;
    for (let i = 0; i < PARTS[k].length; i++) { tout.set(await morceau(k + '.' + (i + 1) + '.bin', PARTS[k][i]), o); o += PARTS[k][i]; }
    s[k] = await ort.InferenceSession.create(tout, { executionProviders: ['wasm'] }); tout = null;
  }
  S = s;
}
const F = function (d, dims) { return new ort.Tensor('float32', d, dims); };
async function parler(txt, l, v, essai) {
  txt = txt.normalize('NFKD').replace(/[\u2018\u2019´`]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[–—‑]/g, '-').replace(/\s+/g, ' ').trim(); if (!/[.!?;:,)]$/.test(txt)) txt += '.';
  const ids = Array.from('<' + l + '>' + txt + '</' + l + '>').map(function (c) { return lettres[c.codePointAt(0)]; }).filter(function (i) { return i !== undefined && i >= 0; }), n = ids.length;
  const T = new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, n]), tm = F(new Float32Array(n).fill(1), [1, 1, n]), a = 50 * 256, d = 8 * 16, i = V[v] || 0, ttl = F(voix.slice(i * a, (i + 1) * a), [1, 50, 256]), dp = F(voix.slice(2 * a + i * d, 2 * a + (i + 1) * d), [1, 8, 16]);
  const sec = (await S.duration_predictor.run({ text_ids: T, style_dp: dp, text_mask: tm })).duration.data[0], emb = (await S.text_encoder.run({ text_ids: T, style_ttl: ttl, text_mask: tm })).text_emb;
  if (sec > 1.6 + 0.14 * txt.length && !essai) return parler(txt, l, v, 1);   /* durée anormale : on refait une fois */
  const L = Math.floor((Math.floor(sec * SR) + BLOC - 1) / BLOC), lm = F(new Float32Array(L).fill(1), [1, 1, L]); let x = new Float32Array(DIM * L).map(function () { return Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()); });
  for (let k = 0; k < PASSES; k++) x = (await S.vector_estimator.run({ noisy_latent: F(x, [1, DIM, L]), text_emb: emb, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: F([k], [1]), total_step: F([PASSES], [1]) })).denoised_latent.data;
  return (await S.vocoder.run({ latent: F(x, [1, DIM, L]) })).wav_tts.data.slice(0, Math.floor(sec * SR));
}
/* Silences coupés au début et à la fin, volume égal d'une phrase à l'autre, puis mp3 */
function mp3(w, pause) {
  const pas = 441, N = Math.floor(w.length / pas), E = []; let max = 0; for (let i = 0; i < N; i++) { let e = 0; for (let j = i * pas; j < (i + 1) * pas; j++) e += w[j] * w[j]; E.push(Math.sqrt(e / pas)); max = Math.max(max, E[i]); }
  let a = 0, b = N - 1; while (a < b && E[a] < max * 0.02) a++; while (b > a && E[b] < max * 0.02) b--; a = Math.max(0, a - 4) * pas; b = Math.min(N, b + 9) * pas;
  let e = 0, n = 0, c = 0; for (let i = a; i < b; i++) { const y = Math.abs(w[i]); if (y > max * 0.1) { e += y * y; n++; } if (y > c) c = y; } const g = Math.min(0.13 / Math.sqrt(e / Math.max(1, n)), 0.95 / Math.max(c, 1e-6)); if (!isFinite(g)) throw new Error('son vide');
  const P = new Int16Array(b - a + Math.round(SR * (pause || 0) / 1000)); for (let i = a; i < b; i++) { const q = Math.min(1, (i - a) / 220, (b - i) / 220); P[i - a] = Math.max(-32767, Math.min(32767, w[i] * g * q * 32767)); }
  const enc = new lamejs.Mp3Encoder(1, SR, 56), R = []; for (let i = 0; i < P.length; i += 1152) { const z = enc.encodeBuffer(P.subarray(i, i + 1152)); if (z.length) R.push(new Uint8Array(z)); } const z = enc.flush(); if (z.length) R.push(new Uint8Array(z));
  const out = new Uint8Array(R.reduce(function (s, x) { return s + x.length; }, 0)); let o = 0; R.forEach(function (x) { out.set(x, o); o += x.length; }); return { b: out.buffer, s: P.length / SR };
}
let file = Promise.resolve();
onmessage = function (e) {
  const m = e.data; file = file.then(async function () {
    try { if (m.cmd === 'charger') { await charger(); postMessage({ ev: 'pret' }); } else if (m.cmd === 'dire') { const r = mp3(await parler(m.t, m.l, m.v), m.p); postMessage({ ev: 'son', id: m.id, mp3: r.b, s: r.s }, [r.b]); } }
    catch (x) { postMessage({ ev: 'erreur', id: m.id, m: String(x && x.message || x).slice(0, 200) }); }
  });
};

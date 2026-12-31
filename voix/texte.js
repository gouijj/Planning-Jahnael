/* Mon rythme : prépare un texte pour la lecture à voix haute. Chargé seulement quand il sert (fiches de langue, préparation des voix).
   VoixTexte.segs(texte, langue, mots) → [{ t: texte à prononcer, l: 'fr' | 'en' | …, p: pause après, en ms }] */
var VoixTexte = (function () {
/* Texte de fiche → texte à prononcer (chiffres, siècles, rois, fractions, signes et unités en toutes lettres) */
const U = ['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'], DZ = ['','','vingt','trente','quarante','cinquante','soixante'];
function lt100(n) { if (n < 20) return U[n]; if (n < 70) { const d = Math.floor(n / 10), u = n % 10; return DZ[d] + (u === 0 ? '' : u === 1 ? ' et un' : '-' + U[u]); } if (n < 80) return n === 71 ? 'soixante et onze' : 'soixante-' + U[n - 60]; return n === 80 ? 'quatre-vingts' : 'quatre-vingt-' + U[n - 80]; }
function lt1000(n) { const c = Math.floor(n / 100), r = n % 100; return ((c ? (c > 1 ? U[c] + ' ' : '') + 'cent' + (c > 1 && !r ? 's' : '') : '') + (r || !c ? (c ? ' ' : '') + lt100(r) : '')); }
function nb(n) { n = Math.floor(n); if (n < 1000) return lt1000(n); if (n < 1e6) { const m = Math.floor(n / 1000), r = n % 1000; return (m > 1 ? lt1000(m).replace(/(cent|vingt)s$/, '$1') + ' ' : '') + 'mille' + (r ? ' ' + lt1000(r) : ''); } if (n < 1e12) { const g = n >= 1e9 ? 1e9 : 1e6, m = Math.floor(n / g), r = n % g; return nb(m) + (g === 1e9 ? ' milliard' : ' million') + (m > 1 ? 's' : '') + (r ? ' ' + nb(r) : ''); } return String(n); }
function ordi(n) { if (n === 1) return 'premier'; const w = nb(n); return (/neuf$/.test(w) ? w.slice(0, -1) + 'v' : /cinq$/.test(w) ? w + 'u' : w.replace(/s$/, /trois$/.test(w) ? 's' : '').replace(/e$/, '')) + 'ième'; }
const RO = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
function rom(s) { let t = 0; for (let i = 0; i < s.length; i++) { const a = RO[s[i]], b = RO[s[i + 1]] || 0; t += a < b ? -a : a; } return t; }
const UN = [['km/h','kilomètre','s par heure'],['m/s','mètre','s par seconde'],['km²','kilomètre','s carrés'],['cm²','centimètre','s carrés'],['m²','mètre','s carrés'],['cm³','centimètre','s cubes'],['m³','mètre','s cubes'],['km','kilomètre','s'],['cm','centimètre','s'],['mm','millimètre','s'],['dm','décimètre','s'],['m','mètre','s'],['kg','kilo','s'],['mg','milligramme','s'],['g','gramme','s'],['cL','centilitre','s'],['cl','centilitre','s'],['mL','millilitre','s'],['ml','millilitre','s'],['L','litre','s'],['l','litre','s'],['min','minute','s'],['s','seconde','s'],['h','heure','s'],['€','euro','s']];
const FEM = /minute|seconde|heure/;
function dire(t) {
  t = String(t || '').replace(/\s*&\s*/g, ' et ').replace(/\*\*/g, '').replace(/[\u00A0\u202F\u2009]/g, ' ').replace(/→/g, ', puis ').replace(/[\u{1F000}-\u{1FAFF}\u{2300}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, ' ');
  t = t.replace(/\((\s*)ex\.?\s*:?\s*/gi, '(par exemple ').replace(/\bex\.\s*:?/gi, 'par exemple').replace(/\bc\.-à-d\./gi, 'c\'est-à-dire').replace(/\betc\./gi, 'et cetera.').replace(/\bav\. J\.?-C\.?/g, 'avant Jésus-Christ').replace(/\bapr?\. J\.?-C\.?/g, 'après Jésus-Christ');
  t = t.replace(/\b([IVX]+)(er|re|e|ème|ème)(?![\p{L}])/gu, function (m, r, s) { const n = rom(r); return n === 1 ? (s === 're' ? 'première' : 'premier') : ordi(n); });
  t = t.replace(/\b(\p{Lu}[\p{L}'-]+) ([IVX]{1,5})\b(?!['’])/gu, function (m, a, r) { return (r === 'I' || r === 'V' || r === 'X') && !/^(Louis|Henri|Charles|François|Napoléon|Philippe|Jean|Pie|Élisabeth|Elizabeth|Guillaume|Ramsès|Chapitre|Acte|Leçon)$/.test(a) ? m : a + ' ' + nb(rom(r)); });
  t = t.replace(/(\d) (?=\d{3}(?!\d))/g, '$1');
  t = t.replace(/\b1(er|re)\b/g, function (m, s) { return s === 're' ? 'première' : 'premier'; }).replace(/\b(\d+)(?:e|ème|ème|nd|nde)\b/g, function (m, n) { return ordi(+n); });
  t = t.replace(/(\d{1,2}) ?[h:] ?(\d{2})\b/g, function (m, h, mi) { return +h < 25 && +mi < 60 ? nb(+h).replace(/un$/, 'une') + ' heure' + (+h > 1 ? 's' : '') + (+mi ? ' ' + nb(+mi) : '') : m; });
  t = t.replace(/(^|[^\d,/])(\d+)\/(\d+)(?![\d/])/g, function (m, p, a, b) { a = +a; b = +b; const D = { 2: ['demi', 'demis'], 3: ['tiers', 'tiers'], 4: ['quart', 'quarts'] }[b]; return p + (D ? nb(a) + ' ' + D[a > 1 ? 1 : 0] : b <= 20 || b === 100 ? nb(a) + ' ' + ordi(b) + (a > 1 ? 's' : '') : nb(a) + ' sur ' + nb(b)); });
  t = t.replace(/(\d) ?° ?C\b/g, '$1 degrés').replace(/(\d) ?°/g, '$1 degrés').replace(/ ?%/g, ' pour cent');
  UN.forEach(function (u) { t = t.replace(new RegExp('(\\d+(?:,\\d+)?) ?' + u[0].replace('/', '\\/') + '(?![\\p{L}\\d²³/])', 'gu'), function (m, n) { const v = parseFloat(n.replace(',', '.')); return (v === 1 && FEM.test(u[1]) ? 'une' : n) + ' ' + u[1] + (v >= 2 ? u[2] : u[2].replace(/^s/, '').replace(/s\b/, '')); }); });
  t = t.replace(/(^|[^\d,])([01]) degrés/g, '$1$2 degré');
  t = t.replace(/ ?[×✕] ?|(\d) ?[x*] ?(?=\d)/g, '$1 fois ').replace(/ ?÷ ?/g, ' divisé par ').replace(/(\d) ?\+ ?(?=[\d\p{L}])/gu, '$1 plus ').replace(/(\d) ?[-−–] ?(?=\d)/g, '$1 moins ').replace(/(^|[\s(=])[-−](?=\d)/g, '$1moins ').replace(/ ?≠ ?/g, ' est différent de ').replace(/ ?≈ ?/g, ' environ ').replace(/(\d) ?< ?/g, '$1 est plus petit que ').replace(/(\d) ?> ?/g, '$1 est plus grand que ');
  t = t.replace(/([\d\p{L}]) ?= ?(?=[-−]?\d)/gu, '$1 égale ').replace(/ ?= ?/g, ', c\'est ');
  t = t.replace(/\d+,\d+/g, function (m) { const q = m.split(','); return nb(+q[0]) + ' virgule ' + q[1].replace(/^(0+)(?=\d)/, function (z) { return 'zéro '.repeat(z.length); }).replace(/\d+/, function (d) { return nb(+d); }); }).replace(/\d+/g, function (m, i, z) { if (/\p{L}/u.test(z[i - 1] || '')) return ' ' + nb(+m); return m.length > 12 ? m : (m.length > 1 && m[0] === '0' ? m.split('').map(function (c) { return U[+c]; }).join(' ') : nb(+m)); });
  const feminin = function (x) { return x.replace(/(^|[^\p{L}])(un) (minutes?|secondes?|heures?|pages?|parties?|phrases?|questions?|fois|étapes?|années?|journées?|semaines?|lignes?|lettres?|personnes?|unités?|dizaines?|centaines?|feuilles?|règles?|tonnes?|calories?)(?=[^\p{L}]|$)/giu, '$1$2e $3'); };
  return feminin(t.replace(/\s*[()]\s*/g, ', ').replace(/[«»“”"]/g, '').replace(/\s+([,.])/g, '$1').replace(/,\s*([,.])/g, '$1').replace(/([.!?…]),/g, '$1').replace(/\s+/g, ' ').trim());
}

/* ---- Langue de chaque mot, pour les cours de langue : on compare aux mots courants de chaque langue, et on évite de changer
   de langue au milieu d'un groupe de mots (calcul du chemin le moins coûteux entre deux langues). ---- */
const LANGUES = { en: /angl|engl/i, es: /espag|spani/i, de: /allem|germa|deuts/i, it: /ital/i, pt: /portug/i };
function langueDe(matiere) { return Object.keys(LANGUES).find(function (l) { return LANGUES[l].test(String(matiere || '')); }) || ''; }
const LI = ['en', 'es', 'de', 'it', 'pt'], cache = {};
function lex(l, mots) {
  if (cache[l]) return cache[l]; const k = String(LI.indexOf(l)), fr = {}, et = {}, com = {};
  mots.fr.split(' ').forEach(function (w) { const q = w.split(':'); if (!q[1] || q[1].indexOf(k) < 0) fr[q[0]] = 1; else com[q[0]] = 1; }); mots[l].split(' ').forEach(function (w) { et[w] = 1; });
  return (cache[l] = { fr: fr, et: et, com: com });
}
const FORME = { en: /^(?:.*(?:n't|'s|'m|'re|'ve|'ll|'d)|.*(?:ing|ly)|.*(?:ght|wh|ck|sh|ee|oo|th|w|k).*)$/, es: /[ñ¿¡]|.*(?:ción|dad|ando|iendo)$/, de: /[äöüß]|sch|cht|ung$|^[A-ZÄÖÜ].*(?:heit|keit)$/, it: /.*(?:zione|gli|cchi|tto|zza)$/, pt: /[ãõ]|ção$|nh/ };
const LETTRE = /^[b-df-hj-np-tv-xz]$/, NOMS = { b: 'bé', c: 'cé', d: 'dé', f: 'effe', g: 'gé', h: 'ache', j: 'ji', k: 'ka', l: 'elle', m: 'emme', n: 'enne', p: 'pé', q: 'cu', r: 'erre', s: 'esse', t: 'té', v: 'vé', w: 'double vé', x: 'ixe', z: 'zède' };
function epeler(t) { return t.replace(/(^|[\s,])([b-df-hj-np-tv-xz])(?=[\s,.!?:;]|$)/g, function (m, a, c, i) { return /\d\s*$/.test(t.slice(0, i)) ? m : a + NOMS[c]; }); }
function note(w, l, X, gras, bord, titre) {
  if (w.charAt(0) === '§') return [5, 0]; if (LETTRE.test(w)) return [1.5, 0];   /* « on ajoute un s » : la lettre est dite en français */
  const b = w.toLowerCase().replace(/’/g, "'"), el = b.match(/^(l|d|qu|j|n|s|c|m|t|jusqu|lorsqu|puisqu)'(.+)$/); let f = 0, e = 0;
  if (l === 'en' && /(?:n't|'s|'m|'re|'ve|'ll|'d)$/.test(b)) return [0, 4];
  if (el) return [4, 0];
  if (X.com[b]) return [0, gras ? 0.6 : 0].map(function (v, i) { return i && l === 'en' && bord && b === 'a' ? 2 : (!i && titre ? 2 : v); });   /* mots communs aux deux langues (« question », « train ») : c'est le voisinage qui décide */
  if (X.fr[b]) f += 2; if (X.et[b]) e += 2;
  if (/[éèêëàâçùûîïôœ]/.test(b) && !(l !== 'en' && X.et[b])) f += l === 'en' ? 3 : 1;
  if (!f && !e) { if (FORME[l].test(b)) e += 1; else if (/(?:eau|eux|euse|ez|ment|oir|ais|ait|ier|ière|elle|ette|que)$/.test(b)) f += 1; }
  if (gras && e >= f) e += 0.6; if (l === 'en' && bord && (b === 'a' || b === 'an')) e += 2; if (titre && e - f < 2) f += 2; return [f, e];
}
function parLangue(txt, l, mots) {
  const X = lex(l, mots), T = []; let gras = false, cote = false, bord = true, m; const re = /\*\*|[«»“”"]|[.!?;:,()\[\]\n…–—]|\s+|[^\s*«»“”"!?;:,()\[\]\n…–—.]+|\*/g;
  while ((m = re.exec(txt))) { const s = m[0];
    if (s === '**') { gras = !gras; bord = true; continue; } if (/^[«“]/.test(s)) { cote = true; bord = true; continue; } if (/^[»”]/.test(s)) { cote = false; bord = true; continue; } if (s === '"') { cote = !cote; bord = true; continue; }
    if (/^\s+$/.test(s)) { T.push({ s: ' ' }); continue; } if (s === '*') continue; if (/^[^\p{L}\d]+$/u.test(s)) { T.push({ s: s }); bord = true; continue; }
    T.push({ s: s, w: s.replace(/^[^\p{L}\d'’§]+|[^\p{L}\d'’]+$/gu, ''), b: bord || s.charAt(0) === '§', g: gras || cote }); bord = s.charAt(0) === '§'; }
  const W = T.filter(function (t) { return t.w; }); if (!W.length) return [];
  const dp = T.findIndex(function (t) { return t.s === ':'; }); T.slice(0, Math.max(0, dp)).filter(function (t) { return t.w; }).forEach(function (t, i, a) { if (a.length < 3) t.h = true; });
  let c = [-0.3, 0]; const P = [];
  W.forEach(function (t, i) { const n = /\d/.test(t.w) && !/\p{L}/u.test(t.w) ? [0, 0] : note(t.w, l, X, t.g, t.b, t.h), sw = t.b ? 0.8 : 1.9; const a = c[0], b = c[1], p = [a <= b + sw ? 0 : 1, b < a + sw - 0.001 ? 1 : 0]; P.push(p); c = [Math.min(a, i ? b + sw : a) - n[0], Math.min(b, i ? a + sw : b) - n[1]]; });
  let k = c[0] <= c[1] ? 0 : 1; for (let i = W.length - 1; i >= 0; i--) { W[i].k = k; if (i) k = P[i][k]; }
  const R = []; let cur = null; T.forEach(function (t) { if (t.w) { if (!cur || cur.k !== t.k) { cur = { k: t.k, t: '' }; R.push(cur); } cur.t += t.s; } else if (cur) cur.t += t.s; });
  return R.map(function (r) { return { t: r.t.replace(/§/g, '').replace(/\s+([,.])/g, '$1').trim(), l: r.k ? l : 'fr' }; });
}
/* Phrases : coupées à la ponctuation forte, puis aux virgules si elles dépassent 220 signes */
function phrases(t) {
  const out = []; (t.match(/[^.!?…]+(?:[.!?…]+(?=\s|$)|[.!?…](?=\S)|$)/g) || [t]).reduce(function (acc, s) { if (acc.length && /[.](?:$)/.test(acc[acc.length - 1]) && /^\S/.test(s)) acc[acc.length - 1] += s; else acc.push(s); return acc; }, []).forEach(function (s) {
    s = s.trim(); while (s.length > 220) { let k = s.lastIndexOf(', ', 220); if (k < 60) k = s.lastIndexOf(' ', 220); if (k < 1) k = 220; out.push(s.slice(0, k + 1).trim()); s = s.slice(k + 1).trim(); } if (/[\p{L}\d]/u.test(s)) out.push(s); });
  return out;
}
const PROPRE = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu;
function segs(texte, l, mots) {
  const R = [];
  String(texte || '').split('\n').forEach(function (ligne) {
    if (!/[\p{L}\d]/u.test(ligne)) return; const debut = R.length;
    if (l && mots) {
      const x = ligne.replace(PROPRE, ' ').replace(/([.!?])?\s+\/\s+/g, function (m, a) { return (a || '.') + ' '; }).replace(/\s*(?:→|⇒|=)\s*/g, ', ').replace(/\s\+\s/g, ' §plus ').replace(/_+/g, '…').replace(/(^|\s)[-–](?=\p{L})/gu, '$1');
      parLangue(x, l, mots).forEach(function (r) { r.t.split(/\s*:\s+/).forEach(function (bout, n, tous) { phrases(r.l === 'fr' ? dire(epeler(bout)) : bout.replace(/[()\[\]]/g, ' ').replace(/\s+/g, ' ')).forEach(function (s) { s = s.replace(/^[\s,;:.]+/, '').replace(/[\s,;:(]+$/, ''); if (/[\p{L}\d]/u.test(s)) R.push({ t: s, l: r.l, p: /[.!?…]$/.test(s) ? 320 : (n < tous.length - 1 ? 260 : 170) }); }); }); });
    } else phrases(dire(ligne)).forEach(function (s) { R.push({ t: s, l: 'fr', p: 320 }); });
    if (R.length > debut) R[R.length - 1].p = 520;
  });
  return R;
}
return { segs: segs, dire: dire, langueDe: langueDe };
})();
if (typeof module !== 'undefined') module.exports = VoixTexte;

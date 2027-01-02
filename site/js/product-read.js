/* What a shop writes about a product, pasted or shared as it stands → the numbers in it. Worked out on this device; the page itself is never opened or asked.
     readProduct(text, unit) → { name, url, kind, dims: [w, d, h] (null = not found), cartons: [[w, h, l]], order } or null
   order: the three sizes came without names, in the usual order. Nothing is kept from here: the form shows it, and the person checks it. */
import { link } from './products.js';

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ');
/* how a word for a length begins; single letters count only right before a number */
const WORDS = { w: 'width|πλατοσ|πλ\\.|w|π', d: 'depth|βαθοσ|βαθ\\.|d|β', h: 'height|υψοσ|υψ\\.|h|υ', l: 'length|μηκοσ|μηκ\\.|l|μ' };
const NUM = '(\\d{1,4}(?:[.,]\\d{1,2})?)(?!\\d)', UNIT = '(?:\\s*(mm|χιλ(?:ιοστα|\\.)?|cm|εκ(?:ατοστα|\\.)?|inches|inch|in\\b|["″”]|m\\b|μετρα|μ\\.?(?![α-ω])))?';
/* a height of the seat, a leg or a cushion is not the height of the piece */
const PART = /(seat|sitting|arm|armrest|leg|legs|back|backrest|cushion|mattress|inner|inside|internal|shelf|drawer|free|under|max|maximum|min|minimum|load|package|καθισματοσ|μπρατσου|ποδιων|πλατησ|στρωματοσ|εσωτερικο|εσωτερικη|ραφιου|συρταριου|μεγιστο|ελαχιστο)[\s:]*$/;
const BOX = /packag|carton|parcel|συσκευασι|κιβωτι|κουτα|δεμα/;
const KIND = [['sofabed', /sofa.?bed|καναπεσ.?κρεβατι/], ['corner', /corner.?sofa|sectional|chaise|γωνιακ/], ['armchair', /arm.?chair|πολυθρον/], ['sofa', /sofa|couch|settee|καναπ/], ['tv', /tv.?(bench|unit|stand)|media unit|επιπλο.?τηλε/], ['wardrobe', /wardrobe|closet|ντουλαπα/], ['dresser', /chest of|dresser|συρταριερα/], ['bookcase', /bookcase|shelving|book.?shelf|βιβλιοθηκ|ραφιερα/], ['sideboard', /sideboard|buffet|μπουφε/], ['fridge', /fridge|refrigerator|ψυγει/], ['washer', /washing machine|πλυντηριο/], ['dining', /dining.?table|τραπεζαρια/], ['desk', /desk|γραφει/], ['single', /single bed|μονο κρεβ/], ['bed', /\bbed\b|κρεβατ/]];
const cmOf = (n, u) => { const v = parseFloat(n.replace(',', '.')); return Math.round(10 * (/^(mm|χιλ)/.test(u) ? v / 10 : /^(in|["″”])/.test(u) ? v * 2.54 : /^(m|μ)/.test(u) ? v * 100 : v)) / 10; };

function triple(s, unit) {
  const r = new RegExp(`${NUM}${UNIT}\\s*(?:\\([a-zα-ω]\\)\\s*)?[x×χ*]\\s*${NUM}${UNIT}\\s*(?:\\([a-zα-ω]\\)\\s*)?[x×χ*]\\s*${NUM}${UNIT}`, 'g'), out = [];
  for (const m of s.matchAll(r)) { const u = m[6] || m[4] || m[2] || unit; out.push([m[1], m[3], m[5]].map((n, i) => cmOf(n, m[2 + 2 * i] || u))); } return out;
}
/* every named length, in the order of the page */
function named(s, unit) {
  const out = []; for (const [k, w] of Object.entries(WORDS)) for (const m of s.matchAll(new RegExp(`(?<![a-zα-ω0-9])(?:${w})(?:\\s*\\((mm|cm|m|in|εκ\\.?|μ\\.?|χιλ\\.?)\\))?\\s*[:=.\\-–]?\\s*${NUM}${UNIT}`, 'g'))) if (!PART.test(s.slice(Math.max(0, m.index - 16), m.index))) out.push({ k, at: m.index, v: cmOf(m[2], m[3] || m[1] || unit) });
  if (!out.length) for (const m of s.matchAll(new RegExp(`${NUM}${UNIT}\\s*\\(([wdhlπβυμ])\\)`, 'g'))) out.push({ k: { π: 'w', β: 'd', υ: 'h', μ: 'l' }[m[3]] || m[3], at: m.index, v: cmOf(m[1], m[2] || unit) });
  return out.sort((a, b) => a.at - b.at);
}
const good = v => Number.isFinite(v) && v >= 2 && v <= 900;
export function readProduct(text, unit = 'cm') {
  const raw = String(text || '').slice(0, 20000), url = link((/https?:\/\/[^\s<>"']+/.exec(raw) || [''])[0]), body = raw.replace(/https?:\/\/\S+/g, ' '), s = plain(body); if (!raw.trim()) return null;
  let slug = ''; if (url) try { slug = decodeURIComponent(new URL(url).pathname).split('/').filter(p => /[a-zα-ωά-ώ]{3}/i.test(p)).sort((a, b) => b.length - a.length)[0] || ''; } catch { /* an address that is not text */ } slug = slug.replace(/\.(html?|php|aspx)$/i, '').replace(/[-_+]+/g, ' ').replace(/\b[a-z]?\d{5,}\b/gi, '').trim();
  const cut = s.search(BOX), main = cut > 0 ? s.slice(0, cut) : s, pack = cut > 0 ? s.slice(cut) : '', kind = (KIND.find(([, r]) => r.test(main)) || KIND.find(([, r]) => r.test(plain(slug))) || [''])[0];
  const N = named(main, unit), one = k => (N.find(q => q.k === k && good(q.v)) || {}).v ?? null; let w = one('w'), d = one('d'), h = one('h'), order = false; const l = one('l');
  /* a length beside a width: along the wall for a sofa or a table, from the wall for a bed */
  if (l !== null && d === null) { if (w === null) w = l; else if (kind === 'bed' || kind === 'single') d = l; else { d = w; w = l; } }
  if (w === null && d === null && h === null) { const T = triple(main, unit).find(q => q.every(good)); if (T) { [w, d, h] = T; order = true; } }
  /* boxes: three numbers in a row, or width, height and length by name, one box after the other */
  const cartons = triple(pack, unit).filter(q => q.every(v => v >= 1 && v <= 900)); if (!cartons.length) { let b = {}; for (const q of named(pack, unit)) { const k = q.k === 'd' ? 'l' : q.k; if (k in b) b = {}; b[k] = q.v; if ('w' in b && 'h' in b && 'l' in b) { cartons.push([b.w, b.h, b.l]); b = {}; } } }
  const line = body.split(/\r?\n/).map(q => q.trim()).find(q => /[a-zα-ωά-ώ]{3}/i.test(q) && !new RegExp(`^(?:${WORDS.w}|${WORDS.d}|${WORDS.h}|${WORDS.l})\\s*[:(\\d]`).test(plain(q)) && !BOX.test(plain(q).slice(0, 14))) || '';
  const name = (line.replace(new RegExp(`[,·|–-]?\\s*${NUM}${UNIT}\\s*[x×χ*].*$`, 'i'), '').trim() || slug).slice(0, 60); const out = { name, url, kind, dims: [w, d, h].map(v => good(v) ? v : null), cartons: cartons.slice(0, 12), order };
  return out.name || out.url || out.dims.some(v => v !== null) || out.cartons.length ? out : null;
}

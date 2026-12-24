/* The plan to scale on A4, with a 10 cm line to check the printer and the furniture to cut out.
   Phones differ in how they print a web page, so there is also a real PDF file with fixed A4 pages. */
import { S, nameOf } from './store.js';
import { bounds } from './geom.js';
import { flat } from './catalog.js';
import { scene, tape, wallTapes, piece, palette, outline, NUM, T } from './draw.js';
import { t, thing, metres, sizeText } from './words.js';
import { h, btn, sheet, say } from './dom.js';
import { send, fileName } from './screens/menu.js';

const DPI = 220, MM = DPI / 25.4, W = Math.round(210 * MM), H = Math.round(297 * MM), INK = '#14302D';
const page = () => { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H); c.fillStyle = INK; c.textBaseline = 'alphabetic'; return { cv, c }; };
const text = (c, s, x, y, mm, weight = 600, max = 190) => { c.font = `${weight} ${mm * MM}px ${NUM}`; c.fillStyle = INK; c.fillText(s, x * MM, y * MM, max * MM); };
function check(c, y) { c.strokeStyle = INK; c.lineWidth = 0.35 * MM; c.beginPath(); const x = 12; c.moveTo(x * MM, y * MM); c.lineTo((x + 100) * MM, y * MM); for (let k = 0; k <= 10; k++) { c.moveTo((x + k * 10) * MM, y * MM); c.lineTo((x + k * 10) * MM, (y - (k % 10 ? 2.5 : 5)) * MM); } c.stroke(); text(c, t('p_check'), 12, y + 5.5, 3.6, 400); }
/* the pages as canvases, and the scale that fits */
export function pages(room) {
  const r = { ...room, floor: 'oak', style: room.style || 'shutter' }, b = bounds(r.poly), w = b[2] - b[0] + 2 * T, d = b[3] - b[1] + 2 * T, side = w > d, a = side ? d : w, l = side ? w : d, n = [20, 25, 50, 75, 100].find(k => a * 10 / k <= 172 && l * 10 / k <= 222) || 100, s = 10 / n * MM, out = [], one = page(), c = one.c; out.push(one.cv); // s = canvas pixels per cm of room
  text(c, nameOf(room), 12, 17, 8, 700); text(c, t('p_scale', { n }) + ', ' + metres(b[2] - b[0]) + ' × ' + metres(b[3] - b[1]) + ' ' + t('m'), 12, 24.5, 4.6);
  c.save(); c.translate(W / 2 + 5 * MM, 148 * MM); if (side) c.rotate(-Math.PI / 2); const x0 = -(b[0] + b[2]) / 2 * s, y0 = -(b[1] + b[3]) / 2 * s; scene(c, r, { s, x: x0, y: y0 }, { plain: true, soft: false });
  for (const q of wallTapes(r.poly, p => [p[0] * s + x0, p[1] * s + y0], T * s + 4.5 * MM, 5.5 * MM)) tape(c, q.a, q.b, metres(q.len) + ' ' + t('m'), { turn: side ? -Math.PI / 2 : 0, thick: 5.5 * MM, size: 4.4 * MM, px: s, soft: false, stop: true });
  for (const i of r.items) { if (flat(i)) continue; c.save(); c.translate(i.x * s + x0, i.y * s + y0); c.font = `700 ${3.4 * MM}px ${NUM}`; const q = thing(i.kind) + ' ' + sizeText(i), m = c.measureText(q).width, odd = Math.round(i.r / 90) % 2, across = (odd !== side ? i.d : i.w) * s, down = (odd !== side ? i.w : i.d) * s; c.rotate((side ? Math.PI / 2 : 0) + (m > across && down > across ? -Math.PI / 2 : 0)); c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(-m / 2 - MM, -2.4 * MM, m + 2 * MM, 4.8 * MM); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(q, 0, 1.2 * MM); c.restore(); } c.restore(); check(c, 279);
  const L = r.items.filter(i => !flat(i)).sort((p, q) => q.d - p.d); if (L.length) { let p = page(), x = 12, y = 40, row = 0; const head = () => { out.push(p.cv); text(p.c, t('p_cut'), 12, 17, 5.6, 700); text(p.c, t('p_scale', { n }), 12, 24.5, 4.6); check(p.c, 279); }; head(); const pal = palette(r.style, false); for (const i of L) { let iw = i.w * 10 / n, id = i.d * 10 / n, rot = false; if (iw > 186) { [iw, id] = [id, iw]; rot = true; } if (x + iw > 198) { x = 12; y += row + 13; row = 0; } if (y + id > 266) { p = page(); head(); x = 12; y = 40; row = 0; }
    const g = p.c; g.save(); g.translate((x + iw / 2) * MM, (y + id / 2) * MM); if (rot) g.rotate(Math.PI / 2); g.scale(s, s); g.save(); g.beginPath(); outline(g, i, 0.4); g.clip(); piece(g, i, s, pal); g.restore(); outline(g, i, 0); g.setLineDash([3 * MM / s / 2, 2 * MM / s / 2]); g.lineWidth = 0.3 * MM / s; g.strokeStyle = INK; g.stroke(); g.restore(); text(g, thing(i.kind) + ' ' + sizeText(i), x, y + id + 4.6, 3.4, 600, Math.max(iw, 30)); x += Math.max(iw, 30) + 8; row = Math.max(row, id); } }
  return { out, n };
}
/* a very small PDF writer: one JPEG per A4 page, exact size */
async function pdf(list) {
  const enc = new TextEncoder(), parts = [], at = []; let size = 0; const add = p => { const q = typeof p === 'string' ? enc.encode(p) : p; parts.push(q); size += q.length; }, obj = (n, head, data) => { at[n] = size; add(`${n} 0 obj\n${head}\n`); if (data) { add('stream\n'); add(data); add('\nendstream\n'); } add('endobj\n'); }; add('%PDF-1.4\n'); const n = list.length, A = 595.2756, B = 841.8898;
  obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'); obj(2, `<< /Type /Pages /Count ${n} /Kids [${list.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  for (let i = 0; i < n; i++) { const cv = list[i], blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)), jpg = new Uint8Array(await blob.arrayBuffer()), k = 3 + i * 3, draw = enc.encode(`q ${A} 0 0 ${B} 0 0 cm /I Do Q`); obj(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A} ${B}] /Resources << /XObject << /I ${k + 2} 0 R >> >> /Contents ${k + 1} 0 R >>`); obj(k + 1, `<< /Length ${draw.length} >>`, draw); obj(k + 2, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg); }
  const x = size, m = 3 + n * 3; add(`xref\n0 ${m}\n0000000000 65535 f \n` + at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${m} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
}
const inApp = () => /FBAN|FBAV|Instagram|Viber|Line\/|; wv\)/.test(navigator.userAgent);
export function print(A) {
  const { out, n } = pages(S.room), view = h('img', { cls: 'pic', alt: t('print') }); out[0].toBlob(b => { view.src = URL.createObjectURL(b); }, 'image/png');
  const now = async () => { let p = document.getElementById('paper'); if (p) p.remove(); p = h('div', { id: 'paper' }); document.body.append(p); const I = await Promise.all(out.map(cv => new Promise(r => cv.toBlob(b => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(i); i.src = URL.createObjectURL(b); }, 'image/png')))); p.append(...I); window.print(); }, file = async () => { say(t('making')); try { send(await pdf(out), fileName('pdf'), 'print'); } catch (e) { A.lost(e); } };
  const paper = typeof window.print === 'function' && !inApp(); sheet(t('print'), [h('p', null, t('p_scale', { n }) + '. ' + t('p_how')), view, h('div', { cls: 'row foot' }, btn(t('p_pdf'), file, paper ? 'soft' : 'main'), paper ? btn(t('p_now'), now, 'main', 'print') : null)]);
}
export { pdf };

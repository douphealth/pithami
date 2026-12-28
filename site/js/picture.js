/* The picture to send: the drawing, large, with the answer and every size on it. Always light, 1080 x 1350. */
import { mark } from './units.js';
import { bounds, dist } from './geom.js';
import { flat } from './catalog.js';
import { scene, tape, wallTapes, person, palette, outline, placed, NUM, T } from './draw.js';
import { t, thing, metres, sizeText } from './words.js';
import { pinchPoints } from './plan.js';
import { plain } from './store.js';

const GROUND = { fits: '#A9E3B8', tight: '#FFCF93', no: '#FFB09E', none: '#CBE4DC' }, INK = '#14302D';
function fitText(c, s, max, size, weight = 700) { let f = size; do { c.font = `${weight} ${f}px ${NUM}`; if (c.measureText(s).width <= max) break; f -= 2; } while (f > 14); return f; }
/* the person stands a step before the narrowest point, so that the number stays free */
function before(w) { const p = w.path && w.path.length > 1 ? w.path : [[w.at[0], w.at[1] + 60], w.at]; let k = 0, m = 1e9; p.forEach((q, i) => { const d = dist(q, w.at); if (d < m) { m = d; k = i; } }); let i = k; while (i > 0 && dist(p[i], w.at) < 44) i--; const a = p[i]; return [a[0], a[1], Math.atan2(w.at[1] - a[1], w.at[0] - a[0])]; }
export async function picture(room, o = {}) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'), c = cv.getContext('2d'), v = o.verdict && o.verdict.state !== 'none' ? o.verdict : null, r = { ...room, floor: room.floor || 'oak', style: room.style || 'shutter' }, b = bounds(r.poly), pal = palette(r.style, false); cv.width = W; cv.height = H; c.fillStyle = GROUND[v ? v.state : 'none']; c.fillRect(0, 0, W, H); c.fillStyle = INK; c.textBaseline = 'alphabetic';
  const word = v ? v.word : o.name, fs = fitText(c, word, W - 120, 190); c.fillText(word, 58, 60 + fs * 0.78); let y = 60 + fs * 0.86; const line = (v ? (o.item ? thing(o.item.kind) + ' ' + sizeText(o.item) + ' ' + t('cm') + '. ' : '') + v.sub : '').replace(/\.\. /, '. '); if (line) { const f2 = fitText(c, line, W - 120, 44, 600); y += f2 + 14; c.fillText(line, 60, y); }
  const list = r.items.filter(i => !flat(i)), rows = Math.min(4, Math.ceil(list.length / 2)), foot = (plain() ? 44 : 92) + rows * 44, top = y + 74, box = [116, top + 20, W - 60, H - foot - 40], w = b[2] - b[0] + 2 * T, d = b[3] - b[1] + 2 * T, s = Math.min((box[2] - box[0]) / w, (box[3] - box[1]) / d), x0 = (box[0] + box[2]) / 2 - (b[0] + b[2]) / 2 * s, y0 = (box[1] + box[3]) / 2 - (b[1] + b[3]) / 2 * s, P = p => [p[0] * s + x0, p[1] * s + y0];
  scene(c, r, { s, x: x0, y: y0 }, { dpr: 2.4 }); if (o.item) { c.save(); c.translate(x0, y0); c.scale(s, s); placed(c, o.item, () => { outline(c, o.item, 5 / s); c.lineWidth = 5 / s; c.strokeStyle = INK; c.stroke(); }); c.restore(); }
  for (const q of wallTapes(r.poly, P, T * s + 32, 40)) { const big = r.poly.length === 4 || dist(q.a, q.b) > 200; tape(c, q.a, q.b, metres(q.len) + (big ? ' ' + t('m') : ''), { thick: big ? 44 : 34, size: big ? 36 : 26, px: s, dpr: 2, stop: true }); }
  const wk = o.walk; if (wk && wk.at && wk.cm < 200 && (!v || v.pass)) { const ab = pinchPoints(r, wk.at); if (ab) tape(c, P(ab[0]), P(ab[1]), mark(wk.cm + 0.05, Math.floor), { thick: 36, size: 32, px: s, dpr: 2, stop: true, plate: wk.cm < 60 ? '#C9301A' : wk.cm < 75 ? '#B25C00' : null }); c.save(); c.translate(x0, y0); c.scale(s, s); const W0 = before(wk); person(c, W0[0], W0[1], W0[2], 0, 0, s, 2.4, pal); c.restore(); }
  c.fillStyle = INK; list.slice(0, rows * 2).forEach((i, k) => { const x = k % 2 ? W / 2 + 20 : 60, yy = H - foot + 30 + Math.floor(k / 2) * 44, n = thing(i.kind); c.font = `600 32px ${NUM}`; c.fillText(n, x, yy, 290); const q = Math.min(290, c.measureText(n).width); c.font = `700 32px ${NUM}`; c.fillText(sizeText(i), x + q + 16, yy); });
  if (!plain()) { c.fillStyle = '#FFCE1F'; c.fillRect(60, H - 62, 64, 34); c.fillStyle = '#8A9391'; c.fillRect(56, H - 66, 6, 44); c.strokeStyle = '#1B1A12'; c.lineWidth = 2.5; c.beginPath(); for (let k = 0; k < 5; k++) { c.moveTo(72 + k * 11, H - 62); c.lineTo(72 + k * 11, H - (k % 2 ? 42 : 50)); } c.stroke(); c.fillStyle = INK; c.font = `700 34px ${NUM}`; c.fillText(t('brand'), 142, H - 33); }
  return new Promise((ok, no) => cv.toBlob(q => q ? ok(q) : no(new Error('picture')), 'image/png'));
}

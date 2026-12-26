/* Rooms that are not a rectangle: pick a shape, turn it, then pull the walls or type a number for each. */
import { S, mark, unmark } from '../store.js';
import { t } from '../words.js';
import { bounds, walls, area, simple } from '../geom.js';
import { reshape, setSize, pushIn } from '../fit.js';
import { h, btn, sheet, shut, tapeBox } from '../dom.js';
import { scene, palette } from '../draw.js';

/* corners clockwise from the top left */
export const SHAPES = {
  rect: (w, d) => [[0, 0], [w, 0], [w, d], [0, d]],
  shapeL: (w, d) => [[0, 0], [w * 0.6, 0], [w * 0.6, d * 0.4], [w, d * 0.4], [w, d], [0, d]],
  slant: (w, d) => { const k = Math.min(w, d) * 0.32; return [[0, 0], [w - k, 0], [w, k], [w, d], [0, d]]; },
  notch: (w, d) => [[0, 0], [w * 0.3, 0], [w * 0.3, -45], [w * 0.7, -45], [w * 0.7, 0], [w, 0], [w, d], [0, d]],
  bump: (w, d) => [[0, 0], [w, 0], [w, d], [40, d], [40, d - 40], [0, d - 40]]
};
const quarter = (p, w, d) => { const q = p.map(([x, y]) => [d - y, x]); let k = 0, m = 1e9; q.forEach(([x, y], i) => { const v = x + y * 1.0001; if (v < m) { m = v; k = i; } }); void w; return q.slice(k).concat(q.slice(0, k)); };
const tidy = p => { const b = bounds(p); return p.map(q => [Math.round(q[0] - b[0]), Math.round(q[1] - b[1])]); };
/* a new outline: doors, windows and pieces go to the nearest wall or stay inside */
export function reform(room, poly) {
  const W0 = walls(room.poly), W1 = walls(poly), r = { ...room, poly, openings: room.openings.map(o => ({ ...o })), items: room.items.map(i => ({ ...i })), fixed: [] };
  for (const o of r.openings) { const w = W0[o.wall], c = w && [w.a[0] + w.t[0] * (o.at + o.w / 2), w.a[1] + w.t[1] * (o.at + o.w / 2)]; let best = null, m = 1e9; for (const q of W1) { if (q.len < o.w + 2 || !w || q.n[0] * w.n[0] + q.n[1] * w.n[1] < 0.6) continue; const s = Math.max(o.w / 2, Math.min(q.len - o.w / 2, (c[0] - q.a[0]) * q.t[0] + (c[1] - q.a[1]) * q.t[1])), e = Math.hypot(q.a[0] + q.t[0] * s - c[0], q.a[1] + q.t[1] * s - c[1]); if (e < m) { m = e; best = [q.i, s - o.w / 2]; } } if (!best) { const q = W1.slice().sort((a, b) => b.len - a.len)[0]; o.w = Math.min(o.w, q.len); best = [q.i, 0]; } o.wall = best[0]; o.at = Math.max(0, best[1]); }
  for (const i of r.items) pushIn(r, i); return r;
}
export function shapes(A) {
  const b = bounds(S.room.poly), W = b[2] - b[0], D = b[3] - b[1], put = p => { mark(); const r = reform(S.room, tidy(p)); A.use(r); unmark(); A.changed(); shut(); if (S.screen !== 'size') A.go('size'); else A.draw(); };
  const T = Object.entries(SHAPES).map(([k, f]) => { const cv = h('canvas', { 'aria-hidden': 'true' }), p = tidy(f(W, D)); cv.width = 180; cv.height = 140; cv.style.width = '90px'; cv.style.height = '70px'; const q = bounds(p), s = Math.min(150 / (q[2] - q[0] + 28), 116 / (q[3] - q[1] + 28)), g = cv.getContext('2d'); palette('shutter', A.dark); scene(g, { poly: p, openings: [], items: [], floor: 'oak', style: 'shutter' }, { s, x: 90 - (q[2] - q[0]) * s / 2, y: 70 - (q[3] - q[1]) * s / 2 }, { dark: A.dark, soft: false }); return h('button', { type: 'button', cls: 'b soft', on: { click: () => put(p) } }, cv, h('span', null, t(k))); });
  sheet(t('h_shape'), [h('div', { cls: 'sw' }, T), S.room.poly.length !== 4 || Math.abs(W - D) > 1 ? h('div', { cls: 'foot' }, btn(t('turnShape'), () => { const p = S.room.poly.map(q => [q[0] - b[0], q[1] - b[1]]); mark(); const r = spin(S.room, quarter(p, W, D), D); A.use(r); A.changed(); A.draw(); }, 'soft', 'turn')) : null]);
}
/* the whole room, with everything in it, a quarter turn */
function spin(room, poly, D) { const b = bounds(room.poly), W0 = walls(room.poly), W1 = walls(poly), to = (x, y) => [D - (y - b[1]), x - b[0]], r = { ...room, poly }; r.openings = room.openings.map(o => { const w = W0[o.wall], c = to(w.a[0], w.a[1]), i = W1.findIndex(q => Math.hypot(q.a[0] - c[0], q.a[1] - c[1]) < 0.5); return { ...o, wall: i < 0 ? 0 : i }; }); r.items = room.items.map(i => { const c = to(i.x, i.y); return { ...i, x: c[0], y: c[1], r: (i.r + 90) % 360 }; }); return r; }
/* the outline with wall i as long as asked; what lies beyond it moves along. null when that is no room any more */
export function stretch(room, i, len) { const w = walls(room.poly)[i], n = room.poly.length, dl = len - w.len, p = room.poly.map(q => q.slice()); for (let k = 0; k < n; k++) { const s = (room.poly[k][0] - w.b[0]) * w.t[0] + (room.poly[k][1] - w.b[1]) * w.t[1]; if (s > -1 || k === (i + 1) % n) { p[k][0] += w.t[0] * dl; p[k][1] += w.t[1] * dl; } } return !simple(p) || area(p) < 10000 ? null : p; }
/* type the length of one wall */
export function oneWall(A, i) {
  const room = JSON.parse(JSON.stringify(S.room)), w = walls(room.poly)[i]; mark(); const set = len => { const p = stretch(room, i, len); if (!p) return; const r = reshape(room, p); r.guess.size = false; A.use(r); A.changed(true); if (A.sc.live) A.sc.live(A); };
  const box = tapeBox({ id: 'one', label: t('wallN'), value: w.len, metres: true, min: 15, max: 1500, steps: true, on: set }); sheet(t('wallN'), [box.el, h('div', { cls: 'foot' }, btn(t('done'), () => { box.settle(); shut(); }, 'main'))], { close() { unmark(); A.changed(); A.draw(); } }); box.inp.focus(); void setSize;
}

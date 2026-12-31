/* The room as an architect draws it: black walls, the swing of the doors, windows, furniture in thin lines, every size.
   On paper to scale, and as real lines for drawing programs (SVG, DXF). Everything is made from one list of lines, so all of them show the same.
   A line: { l: layer, p: [[x, y] …] in cm, w: width in mm on paper, dash }. A number: { l, at, dir, s, mm, up }. */
import { unit, squareFeet } from './units.js';
import { S, nameOf } from './store.js';
import { bounds, walls, onWall, area, inside, corners, through } from './geom.js';
import { piece, opening, outer, order, tuck, NUM, T } from './draw.js';
import { KINDS, flat } from './catalog.js';
import { t, metres, one, addWords } from './words.js';
import { words } from './words-lines.js';
import { btn, h } from './dom.js';
import { blank, text, mmPx as MM, paperSheet } from './print.js';

addWords(words);
const TAU = Math.PI * 2, INK = '#101817', { min, max, abs, hypot, round, cos, sin, atan2, PI } = Math;
/* colours for the pen: only two kinds matter, paper and ink */
const PAL = new Proxy({ dark: false, line: 'ink', ink: 'ink', wall: 'ink', screen: 'paper' }, { get: (o, k) => k in o ? o[k] : '#FFFFFF' });

/* ---------- a canvas that remembers lines instead of painting ---------- */
class Pen {
  constructor() { this.out = []; this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.P = []; this.fillStyle = '#FFFFFF'; this.strokeStyle = 'ink'; this.globalAlpha = 1; this.lineWidth = 1; this.dash = false; this.layer = 'FURNITURE'; this.w = 0.15; }
  save() { this.stack.push([this.m.slice(), this.globalAlpha, this.dash, this.fillStyle]); }
  restore() { const q = this.stack.pop(); if (q) [this.m, this.globalAlpha, this.dash, this.fillStyle] = q; }
  mul(a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; }
  translate(x, y) { this.mul(1, 0, 0, 1, x, y); } rotate(r) { this.mul(cos(r), sin(r), -sin(r), cos(r), 0, 0); } scale(x, y) { this.mul(x, 0, 0, y, 0, 0); }
  put(x, y) { const m = this.m; this.x = x; this.y = y; this.P[this.P.length - 1].push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); }
  beginPath() { this.P = []; } moveTo(x, y) { this.P.push([]); this.sx = x; this.sy = y; this.put(x, y); } lineTo(x, y) { if (!this.P.length) this.moveTo(x, y); else this.put(x, y); }
  closePath() { if (this.P.length) this.put(this.sx, this.sy); } rect(x, y, w, d) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + d); this.lineTo(x, y + d); this.closePath(); }
  arc(x, y, r, a, b, back) { this.ellipse(x, y, r, r, 0, a, b, back); }
  ellipse(x, y, rx, ry, rot, a, b, back) { let d = b - a; if (!back) { if (d >= TAU) d = TAU; else if (d < 0) d = ((d % TAU) + TAU) % TAU; } else if (d <= -TAU) d = -TAU; else if (d > 0) d = -(((-d % TAU) + TAU) % TAU); const n = max(2, Math.ceil(abs(d) / (max(rx, ry) > 12 ? 0.13 : 0.4))); for (let i = 0; i <= n; i++) { const q = a + d * i / n, u = rx * cos(q), v = ry * sin(q), X = x + u * cos(rot) - v * sin(rot), Y = y + u * sin(rot) + v * cos(rot); if (i || this.P.length && this.P[this.P.length - 1].length) this.lineTo(X, Y); else this.moveTo(X, Y); } }
  arcTo(x1, y1, x2, y2, r) { const x0 = this.x, y0 = this.y, a = hypot(x0 - x1, y0 - y1), b = hypot(x2 - x1, y2 - y1); if (!(r > 0.01) || a < 1e-6 || b < 1e-6) { this.lineTo(x1, y1); return; } const u = [(x0 - x1) / a, (y0 - y1) / a], v = [(x2 - x1) / b, (y2 - y1) / b], c = u[0] * v[0] + u[1] * v[1], s = u[0] * v[1] - u[1] * v[0]; if (abs(s) < 1e-6) { this.lineTo(x1, y1); return; } const k = r / Math.tan(Math.acos(max(-1, min(1, c))) / 2), A = [x1 + u[0] * k, y1 + u[1] * k], B = [x1 + v[0] * k, y1 + v[1] * k]; this.lineTo(...A); this.quadraticCurveTo(x1, y1, ...B); }
  quadraticCurveTo(a, b, x, y) { const x0 = this.x, y0 = this.y, n = hypot(x - x0, y - y0) > 14 ? 7 : 3; for (let i = 1; i <= n; i++) { const k = i / n, q = 1 - k; this.lineTo(q * q * x0 + 2 * q * k * a + k * k * x, q * q * y0 + 2 * q * k * b + k * k * y); } }
  bezierCurveTo(a, b, c, d, x, y) { const x0 = this.x, y0 = this.y; for (let i = 1; i <= 8; i++) { const k = i / 8, q = 1 - k; this.lineTo(q * q * q * x0 + 3 * q * q * k * a + 3 * q * k * k * c + k * k * k * x, q * q * q * y0 + 3 * q * q * k * b + 3 * q * k * k * d + k * k * k * y); } }
  fillRect(x, y, w, d) { const was = this.P; this.P = []; this.rect(x, y, w, d); this.fill(); this.P = was; } strokeRect(x, y, w, d) { const was = this.P; this.P = []; this.rect(x, y, w, d); this.stroke(); this.P = was; }
  clip() { } setLineDash(d) { this.dash = d.length > 0; } createRadialGradient() { return { addColorStop() { } }; } createLinearGradient() { return { addColorStop() { } }; } getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  fill() { if (this.globalAlpha < 0.5) return; for (const p of this.P) if (p.length > 2) { if (this.fillStyle === 'ink') this.out.push({ l: this.layer, p: [...p, p[0]], w: this.w }); else if (!this.glass) this.out.push({ hide: p, b: bounds(p) }); } }
  stroke() { if (this.globalAlpha < 0.3) return; for (const p of this.P) if (p.length > 1) this.out.push({ l: this.layer, p: p.slice(), w: this.w, dash: this.dash }); }
}

/* what lies under something else is not drawn: cut every line where a later body covers it */
function unhide(list) {
  const out = []; list.forEach((q, i) => {
    if (q.hide) return; const later = list.slice(i + 1).filter(o => o.hide), b = bounds(q.p), over = later.filter(o => o.b[0] < b[2] && o.b[2] > b[0] && o.b[1] < b[3] && o.b[3] > b[1]); if (!over.length) { out.push(q); return; }
    let run = []; const end = () => { if (run.length > 1) out.push({ ...q, p: run }); run = []; };
    for (let k = 0; k < q.p.length - 1; k++) { const A = q.p[k], B = q.p[k + 1], cut = [0, 1], near = over.filter(o => o.b[0] <= max(A[0], B[0]) && o.b[2] >= min(A[0], B[0]) && o.b[1] <= max(A[1], B[1]) && o.b[3] >= min(A[1], B[1])); if (hypot(B[0] - A[0], B[1] - A[1]) < 1e-6) continue;
      for (const o of near) for (let j = 0, n = o.hide.length; j < n; j++) { const C = o.hide[j], D = o.hide[(j + 1) % n], r = [B[0] - A[0], B[1] - A[1]], s = [D[0] - C[0], D[1] - C[1]], x = r[0] * s[1] - r[1] * s[0]; if (abs(x) < 1e-9) continue; const t0 = ((C[0] - A[0]) * s[1] - (C[1] - A[1]) * s[0]) / x, u = ((C[0] - A[0]) * r[1] - (C[1] - A[1]) * r[0]) / x; if (t0 > 1e-6 && t0 < 1 - 1e-6 && u >= -1e-9 && u <= 1 + 1e-9) cut.push(t0); }
      cut.sort((x, y) => x - y); for (let j = 0; j < cut.length - 1; j++) { const a = cut[j], z = cut[j + 1]; if (z - a < 1e-6) continue; const at = v => [A[0] + (B[0] - A[0]) * v, A[1] + (B[1] - A[1]) * v], m = at((a + z) / 2); if (near.some(o => inside(o.hide, m[0], m[1]))) { end(); continue; } if (!run.length) run.push(at(a)); run.push(at(z)); } }
    end();
  }); return out;
}
/* corners that lie on a straight line are not needed */
const thin = p => p.filter((q, i) => { if (!i || i === p.length - 1) return true; const a = p[i - 1], b = p[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]); return l < 1e-6 || abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l > 0.02; });

/* the walls as closed shapes, open where a door or a window is */
export function wallShapes(room) {
  const ws = walls(room.poly), O = outer(ws), n = ws.length, cuts = room.openings.filter(o => ws[o.wall]).sort((a, b) => a.wall - b.wall || a.at - b.at); if (!cuts.length) return { rings: [room.poly.map(p => p.slice()), O], solid: [] }; const solid = [];
  cuts.forEach((o, k) => { const z = cuts[(k + 1) % cuts.length], A = [onWall(ws[o.wall], o.at + o.w, 0)], B = [onWall(ws[o.wall], o.at + o.w, -T)]; let i = o.wall, turns = z.wall !== o.wall ? (z.wall - o.wall + n) % n : z.at >= o.at + o.w - 0.5 && k + 1 < cuts.length ? 0 : n; while (turns-- > 0) { i = (i + 1) % n; A.push(ws[i].a.slice()); B.push(O[i].slice()); } A.push(onWall(ws[z.wall], z.at, 0)); B.push(onWall(ws[z.wall], z.at, -T)); if (A.length > 2 || hypot(A[0][0] - A[1][0], A[0][1] - A[1][1]) > 0.5) solid.push([...A, ...B.reverse()]); }); return { rings: null, solid };
}

/* k = cm of the room for one millimetre of paper */
export function drawing(room, k) {
  const pen = new Pen(), ws = walls(room.poly), L = [], N = [], shapes = wallShapes(room), px = 1.25; pen.layer = 'OPENINGS'; pen.w = 0.2; pen.glass = true;
  for (const o of room.openings) if (ws[o.wall]) { pen.w = 0.2; opening(pen, ws[o.wall], o, px, PAL, { floor: 'none' }); } L.push(...pen.out.filter(q => q.p && !(q.l === 'OPENINGS' && q.p.length > 8 && hypot(q.p[0][0] - q.p[q.p.length - 1][0], q.p[0][1] - q.p[q.p.length - 1][1]) < 0.1 && bounds(q.p)[2] - bounds(q.p)[0] < 6)).map(q => ({ ...q, dash: false })));
  for (const o of room.openings) if (o.kind === 'opening' && ws[o.wall]) for (const f of [0, -T]) { const a = onWall(ws[o.wall], o.at, f), b = onWall(ws[o.wall], o.at + o.w, f), q = L.find(x => x.p.length === 2 && x.p.some(v => hypot(v[0] - a[0], v[1] - a[1]) < 0.1) && x.p.some(v => hypot(v[0] - b[0], v[1] - b[1]) < 0.1)); if (q) q.dash = true; }
  const p2 = new Pen(); for (const it of order(room.items)) { const sky = (KINDS[it.kind] || {}).sky; p2.glass = sky || flat(it); p2.save(); p2.translate(it.x, it.y); p2.rotate(it.r * PI / 180); const from = p2.out.length; piece(p2, tuck(room, it), px, PAL); p2.restore(); if (sky) for (let i = from; i < p2.out.length; i++) p2.out[i].dash = true; }
  L.push(...unhide(p2.out)); for (const q of L) q.p = thin(q.p);
  /* sizes: on the outside, first the way along the wall, then the whole wall */
  const line = (a, b, w, l = 'SIZES') => L.push({ l, p: [a, b], w }), turnIn = i => { const n = ws.length, u = ws[(i + n - 1) % n].t, v = ws[i % n].t; return u[0] * v[1] - u[1] * v[0] < -0.02; }, size = (w, u, v, off, s, under) => { const mid = (u + (u < 0.5 && turnIn(w.i) ? T + 4 : 0) + v - (v > w.len - 0.5 && turnIn(w.i + 1) ? T + 4 : 0)) / 2; const a = onWall(w, u, -off), b = onWall(w, v, -off), len = v - u, d = 1.1 * k, tk = q => line([q[0] - (w.t[0] - w.n[0]) * d * 0.75, q[1] - (w.t[1] - w.n[1]) * d * 0.75], [q[0] + (w.t[0] - w.n[0]) * d * 0.75, q[1] + (w.t[1] - w.n[1]) * d * 0.75], 0.35); line(onWall(w, u - d * 0.9, -off), onWall(w, v + d * 0.9, -off), 0.12); tk(a); tk(b); for (const q of [u, v]) line(onWall(w, q, -T - 1.2 * k), onWall(w, q, -off - 1.1 * k), 0.1); const mm = 2.5, wide = s.length * mm * 0.56 * k, small = wide > len - 1.5 * k; N.push({ l: 'SIZES', at: onWall(w, mid, -off), dir: w.t, s, mm: small ? 2 : mm, up: small && wide * 0.8 > len ? 2 : 1, out: [-w.n[0], -w.n[1]] }); if (under) N.push({ l: 'SIZES', at: onWall(w, mid, -off), dir: w.t, s: under, mm: small ? 2 : mm, up: -1, out: [-w.n[0], -w.n[1]] }); };
  ws.forEach((w, i) => { const O = room.openings.filter(o => o.wall === i).sort((a, b) => a.at - b.at); let off = T + 7.5 * k; if (O.length) { let at = 0; for (const o of O) { if (o.at - at > 1) size(w, at, o.at, off, metres(o.at - at)); size(w, o.at, o.at + o.w, off, metres(o.w), o.h ? metres(o.h) : ''); at = o.at + o.w; } if (w.len - at > 1) size(w, at, w.len, off, metres(w.len - at)); off += 7.5 * k; } if (w.len > 4) size(w, 0, w.len, off, metres(w.len)); });
  /* the name and the area where the floor is free, nearest to the middle */
  const b = bounds(room.poly), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], solid = room.items.filter(i => !flat(i) && !(KINDS[i.kind] || {}).sky), bodies = room.items.filter(i => !(KINDS[i.kind] || {}).sky), name = nameOf(room), txt = [name, unit() === 'ft' ? squareFeet(area(room.poly)) + ' ' + t('ln_ft2') : one(area(room.poly) / 1e4) + ' ' + t('ln_m2')], hw = max(...txt.map(s => s.length)) * 3.4 * 0.31 * k + k, hh = 4.6 * k; let best = null, bd = 1e9;
  for (const B of [bodies, solid]) if (!best) for (let x = b[0] + hw; x <= b[2] - hw + 0.1; x += 8) for (let y = b[1] + hh; y <= b[3] - hh + 0.1; y += 8) { const d = hypot(x - c[0], y - c[1]); if (d >= bd) continue; const box = [[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]]; if (!box.every(q => inside(room.poly, q[0], q[1])) || room.poly.some(q => q[0] > x - hw && q[0] < x + hw && q[1] > y - hh && q[1] < y + hh)) continue; const r = { x, y, w: 2 * hw, d: 2 * hh, r: 0 }; if (B.some(i => corners(i).some((q, j, a) => through(q, a[(j + 1) % 4], r)) || abs(i.x - x) < hw && abs(i.y - y) < hh || corners(r).some(q => { const e = i.r * PI / 180, dx = q[0] - i.x, dy = q[1] - i.y; return abs(dx * cos(e) + dy * sin(e)) < i.w / 2 && abs(-dx * sin(e) + dy * cos(e)) < i.d / 2; }))) continue; best = [x, y]; bd = d; }
  return { lines: L, numbers: N, shapes, label: best ? { at: best, txt, mm: 3.4 } : null, k };
}

/* where a number stands: x, y of its foot in the middle, and its angle, readable from below or from the right */
function stand(q, k, turn) { const T0 = v => turn ? [v[1], -v[0]] : v; const d = T0(q.dir), o = T0(q.out); let a = atan2(d[1], d[0]); if (a > PI / 2 - 0.02 || a < -PI / 2 - 0.02) a += a > 0 ? -PI : PI; const n = [sin(a), -cos(a)], above = (n[0] * o[0] + n[1] * o[1] > 0 ? 1 : -1) * q.up, h0 = q.mm * k, foot = above > 0 ? 0.7 * k + (abs(q.up) - 1) * (h0 + 0.6 * k) : -(0.8 * k + h0 * 0.74), p = T0(q.at); return { x: p[0] + n[0] * foot, y: p[1] + n[1] * foot, a }; }

/* ---------- on paper ---------- */
const SCALES = [10, 20, 25, 30, 40, 50, 75, 100, 150, 200];
export function sheetOf(room, sz) {
  if (room.guess?.draft) { const p = blank(sz); text(p.c, nameOf(room), 12, 17, 8, 700, p.w - 24, INK); text(p.c, t('draftStatus') + ' — ' + t('unknownWall'), 12, 27, 4.4, 600, p.w - 24, '#A52B11'); return { cv: p.cv, n: 0 }; } // walls nobody knows have no lengths to print
  const p = blank(sz), c = p.c, b = bounds(room.poly), W = b[2] - b[0] + 2 * T, H = b[3] - b[1] + 2 * T, side = W > H, a = side ? H : W, l = side ? W : H, n = SCALES.find(q => a * 10 / q <= p.w - 62 && l * 10 / q <= p.h - 106) || 200, k = n / 10, D = drawing(room, k), s = MM / k, X = (b[0] + b[2]) / 2, Y = (b[1] + b[3]) / 2, cx = p.w / 2 * MM, cy = (12 + (p.h - 12 - 40) / 2) * MM, P = q => side ? [cx + (q[1] - Y) * s, cy - (q[0] - X) * s] : [cx + (q[0] - X) * s, cy + (q[1] - Y) * s];
  const path = q => { q.forEach((v, i) => { const [x, y] = P(v); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); }; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.fillStyle = INK;
  for (const q of D.lines) { c.lineWidth = q.w * MM; c.setLineDash(q.dash ? [1.4 * MM, 1 * MM] : []); c.beginPath(); path(q.p); c.stroke(); } c.setLineDash([]); c.beginPath(); if (D.shapes.rings) { for (const r of D.shapes.rings) { path(r); c.closePath(); } c.fill('evenodd'); } else for (const r of D.shapes.solid) { c.beginPath(); path(r); c.closePath(); c.fill(); }
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; for (const q of D.numbers) { const f = stand(q, k, side), m = side ? [cx + (f.x - Y) * s, cy + (f.y + X) * s] : [cx + (f.x - X) * s, cy + (f.y - Y) * s]; c.save(); c.translate(...m); c.rotate(f.a); c.font = `600 ${q.mm * 1.18 * MM}px ${NUM}`; c.fillText(q.s, 0, 0); c.restore(); }
  if (D.label) { const [x, y] = P(D.label.at); D.label.txt.forEach((s0, i) => { c.font = `${i ? 400 : 700} ${(i ? 3.6 : 4.2) * MM}px ${NUM}`; c.fillText(s0, x, y + (i ? 4.4 : -0.8) * MM); }); } c.textAlign = 'left';
  /* the box of the drawing: what it is, the scale, a line to check the printer */
  const y0 = p.h - 34, x0 = 12, x1 = p.w - 12, mid = x0 + (x1 - x0) * 0.56; c.strokeStyle = INK; c.lineWidth = 0.35 * MM; c.strokeRect(x0 * MM, y0 * MM, (x1 - x0) * MM, 22 * MM); c.lineWidth = 0.2 * MM; c.beginPath(); c.moveTo(mid * MM, y0 * MM); c.lineTo(mid * MM, (y0 + 22) * MM); c.moveTo(mid * MM, (y0 + 11) * MM); c.lineTo(x1 * MM, (y0 + 11) * MM); c.stroke();
  text(c, nameOf(room), x0 + 3, y0 + 7.4, 5.4, 700, mid - x0 - 6, INK); text(c, unit() === 'ft' ? t('ln_factsFt', { a: squareFeet(area(room.poly)), h: metres(room.h) }) : t('ln_facts', { a: one(area(room.poly) / 1e4), h: metres(room.h) }), x0 + 3, y0 + 13, 3.7, 400, mid - x0 - 6, INK); text(c, t('ln_site'), x0 + 3, y0 + 18.8, 3.3, 400, mid - x0 - 6, INK); text(c, t('p_scale', { n }), mid + 3, y0 + 7.4, 5, 700, x1 - mid - 6, INK);
  const m = 5 * n / 10 >= 100 ? 100 : 50, len = m / k, bx = mid + 3, by = y0 + 17.6; c.fillStyle = INK; for (let i = 0; i < 4; i++) { const w = len * 2 / 4; c.lineWidth = 0.2 * MM; c.strokeRect((bx + i * w) * MM, (by - 2) * MM, w * MM, 2 * MM); if (i % 2 === 0) c.fillRect((bx + i * w) * MM, (by - 2) * MM, w * MM, 2 * MM); } text(c, '0', bx, by - 3, 2.8, 400, 10, INK); text(c, metres(2 * m) + ' ' + t('m'), bx + len * 2, by - 3, 2.8, 400, 24, INK, 'center');
  text(c, t('ln_read'), x0, p.h - 6.5, 3.2, 400, x1 - x0, '#5E726E'); return { cv: p.cv, n };
}

/* ---------- for drawing programs ---------- */
const scaleOf = (room, sz = 'a4') => { const b = bounds(room.poly), W = b[2] - b[0] + 28, H = b[3] - b[1] + 28, pw = sz === 'a4' ? 148 : 153.9, ph = sz === 'a4' ? 191 : 173.4; return SCALES.find(q => min(W, H) * 10 / q <= pw && max(W, H) * 10 / q <= ph) || 200; };
const f2 = v => String(+v.toFixed(2)), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/* real millimetres of paper at the scale of the sheet, one group for every layer */
export function svg(room) {
  const n = scaleOf(room), k = n / 10, D = drawing(room, k), b = bounds(room.poly), pad = T + 21 * k, x0 = b[0] - pad, y0 = b[1] - pad, W = b[2] - b[0] + 2 * pad, H = b[3] - b[1] + 2 * pad, d = (p, z) => p.map((q, i) => (i ? 'L' : 'M') + f2(q[0]) + ' ' + f2(q[1])).join('') + (z ? 'Z' : ''), G = {}; for (const q of D.lines) (G[q.l] = G[q.l] || []).push(`<path d="${d(q.p)}" stroke-width="${f2(q.w * k)}"${q.dash ? ` stroke-dasharray="${f2(1.4 * k)} ${f2(k)}"` : ''}/>`);
  const font = 'Bahnschrift,DIN Alternate,Roboto Condensed,Arial Narrow,Arial,sans-serif', num = D.numbers.map(q => { const f = stand(q, k, false); return `<text transform="translate(${f2(f.x)} ${f2(f.y)}) rotate(${f2(f.a * 180 / PI)})" font-size="${f2(q.mm * 1.18 * k)}">${esc(q.s)}</text>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f2(W / k)}mm" height="${f2(H / k)}mm" viewBox="${f2(x0)} ${f2(y0)} ${f2(W)} ${f2(H)}"><title>${esc(nameOf(room))}, 1:${n}</title><rect x="${f2(x0)}" y="${f2(y0)}" width="${f2(W)}" height="${f2(H)}" fill="#fff"/>` + ['FURNITURE', 'OPENINGS', 'SIZES'].map(g => `<g id="${g.toLowerCase()}" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${(G[g] || []).join('')}</g>`).join('') + `<path id="walls" fill="${INK}" fill-rule="evenodd" d="${(D.shapes.rings || D.shapes.solid).map(r => d(r, 1)).join('')}"/><g id="numbers" fill="${INK}" font-family="${font}" font-weight="600" text-anchor="middle">${num}${D.label ? D.label.txt.map((s, i) => `<text x="${f2(D.label.at[0])}" y="${f2(D.label.at[1] + (i ? 4.4 : -0.8) * k)}" font-size="${f2((i ? 3.6 : 4.2) * k)}">${esc(s)}</text>`).join('') : ''}</g></svg>`;
}
/* DXF of the kind every program reads (R12), in millimetres of the real room, y upwards */
export function dxf(room) {
  const k = scaleOf(room) / 10, D = drawing(room, k), o = [], g = (c, v) => { o.push(String(c), String(v)); }, mm = v => (v * 10).toFixed(2), uni = s => s.replace(/[^\x20-\x7E]/g, c => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')), b = bounds(room.poly), LAY = [['WALLS', 7], ['OPENINGS', 5], ['FURNITURE', 8], ['SIZES', 1], ['TEXT', 7]];
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$EXTMIN'); g(10, mm(b[0] - T)); g(20, mm(-b[3] - T)); g(30, 0); g(9, '$EXTMAX'); g(10, mm(b[2] + T)); g(20, mm(-b[1] + T)); g(30, 0); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 2); g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0); g(0, 'LTYPE'); g(2, 'DASHED'); g(70, 0); g(3, '__ __ __'); g(72, 65); g(73, 2); g(40, 120); g(49, 70); g(49, -50); g(0, 'ENDTAB'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, LAY.length); for (const [n, c] of LAY) { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, 'CONTINUOUS'); } g(0, 'ENDTAB'); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
  const poly = (p, l, z, dash) => { if (p.length === 2 && !z) { g(0, 'LINE'); g(8, l); if (dash) g(6, 'DASHED'); g(10, mm(p[0][0])); g(20, mm(-p[0][1])); g(30, 0); g(11, mm(p[1][0])); g(21, mm(-p[1][1])); g(31, 0); return; } g(0, 'POLYLINE'); g(8, l); if (dash) g(6, 'DASHED'); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, z ? 1 : 0); for (const q of p) { g(0, 'VERTEX'); g(8, l); g(10, mm(q[0])); g(20, mm(-q[1])); g(30, 0); } g(0, 'SEQEND'); g(8, l); }, word = (s, x, y, a, h1, l) => { g(0, 'TEXT'); g(8, l); g(10, mm(x)); g(20, mm(-y)); g(30, 0); g(40, mm(h1)); g(1, uni(s)); g(50, f2(-a * 180 / PI)); g(72, 1); g(11, mm(x)); g(21, mm(-y)); g(31, 0); };
  for (const r of D.shapes.rings || D.shapes.solid) poly(r, 'WALLS', true); for (const q of D.lines) poly(q.p, q.l, false, q.dash); for (const q of D.numbers) { const f = stand(q, k, false); word(q.s, f.x, f.y, f.a, q.mm * 0.86 * k, 'SIZES'); } if (D.label) D.label.txt.forEach((s, i) => word(s, D.label.at[0], D.label.at[1] + (i ? 4.4 : -0.8) * k, 0, (i ? 2.6 : 3) * k, 'TEXT'));
  g(0, 'ENDSEC'); g(0, 'EOF'); return o.join('\r\n') + '\r\n';
}

const fileOf = (room, x) => { const b = bounds(room.poly); return `pithami-${round(b[2] - b[0])}x${round(b[3] - b[1])}cm.${x}`; };
function save(data, type, name) { const u = URL.createObjectURL(new Blob([data], { type })), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
/* the sheet: look, print, save as PDF, SVG or DXF */
export function lines(A, room = S.room) {
  let n = 0; paperSheet(A, 'ln_title', sz => { const q = sheetOf(room, sz); n = q.n; return { out: [q.cv], hint: n ? t('p_scale', { n }) + '.' : '' }; }, null, () => { if (room.guess?.draft) return null; const r = h('div', { cls: 'row' }, btn(t('ln_dxf'), () => save(dxf(room), 'application/dxf', fileOf(room, 'dxf')), 'soft'), btn(t('ln_svg'), () => save(svg(room), 'image/svg+xml', fileOf(room, 'svg')), 'soft')); r.style.marginTop = '10px'; return r; });
}

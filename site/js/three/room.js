/* The room itself: floor, walls with real holes for doors and windows, frames, curtains, radiators, a picture over the sofa or bed,
   and a little of the hall behind each door. Walls fade away when they stand between you and the room; a low edge stays so the plan can still be read.
   room.low: walls cut at room.h, doors and windows are open at the cut (the whole home from above). */
import { Mesh, S } from './mesh.js';
import { lampsOf } from './light.js';
import { walls, onWall, facing, triangulate, clamp, isWindow, parts, toLocal, overlap, FLAT, roleOf, topOf, RAD } from './base.js';
export const T = 11, EDGE = 6; // wall thickness, height of the edge that stays

/* build along a wall: s from its start, y up, k into the room */
const along = (m, w, s, y, k, f, t = 0) => m.at(w.a[0] + w.t[0] * s + w.n[0] * k, y, w.a[1] + w.t[1] * s + w.n[1] * k, f, { y: -Math.atan2(w.t[1], w.t[0]) / RAD + t });
const bar = (m, w, a, b, y0, y1, k0, k1, s, o) => along(m, w, (a + b) / 2, y0, (k0 + k1) / 2, () => m.box(0, 0, 0, b - a, y1 - y0, Math.abs(k1 - k0), s, o || { r: 0.25 }));

export function roomMeshes(room, deco) {
  const ws = walls(room.poly), n = ws.length, H = room.h, tri = triangulate(room.poly), out = { ws, walls: [] };
  const face = (m, y, up, s) => { for (const t of tri) { const q = up ? [t[0], t[2], t[1]] : t, k = q.map(p => m.v([p[0], y, p[1]], [0, up ? 1 : -1, 0], s)); m.tri(k[0], k[1], k[2]); } };
  { const m = new Mesh(); face(m, 0, true, S.floor); out.floor = m.done(); } { const m = new Mesh(), l = lampsOf(room).pop(); face(m, H, false, S.ceil); m.lathe(l[0], H - 9, l[2], [[0, 0], [14, 0], [18, 2.5], [18.5, 8.9], [0, 8.9]], S.shade, 36); m.lathe(l[0], H - 1.6, l[2], [[0, 0], [20, 0], [20, 1.5], [0, 1.5]], S.metal, 36); out.ceil = m.done(); }
  /* outside corners, so that walls meet cleanly at any angle */
  const O = ws.map((w, i) => { const a = ws[(i + n - 1) % n], d = 1 + a.n[0] * w.n[0] + a.n[1] * w.n[1]; return Math.abs(d) < 0.05 ? onWall(w, 0, -T) : [w.a[0] - (a.n[0] + w.n[0]) * T / d, w.a[1] - (a.n[1] + w.n[1]) * T / d]; });
  const base = new Mesh(), hall = new Mesh(); // the slab under it all; what one sees through the doors
  ws.forEach((w, i) => {
    const op = room.openings.filter(o => o.wall === i).map(o => ({ o, a: o.at, b: o.at + o.w, lo: o.sill, hi: Math.min(room.low ? H : H - 2, o.sill + o.h) })).sort((p, q) => p.a - q.a), N = [w.n[0], 0, w.n[1]], B = [-w.n[0], 0, -w.n[1]], tp = [w.t[0], 0, w.t[1]], tm = [-w.t[0], 0, -w.t[1]];
    const P = (s, y, k = 0) => { const q = onWall(w, s, -k); return [q[0], y, q[1]]; }, R = (s, y, k = 0) => { const q = k && s < 0.05 ? O[i] : k && s > w.len - 0.05 ? O[(i + 1) % n] : onWall(w, s, -k); return [q[0], y, q[1]]; };
    const piece = (m, a, b, y0, y1, top = y1 >= H - 0.1, Q = P) => { if (b - a < 0.05 || y1 - y0 < 0.05) return; m.quad(Q(a, y0), Q(b, y0), Q(b, y1), Q(a, y1), N, S.wall); m.quad(Q(b, y0, T), Q(a, y0, T), Q(a, y1, T), Q(b, y1, T), B, S.trim); if (top) m.quad(Q(a, y1), Q(b, y1), Q(b, y1, T), Q(a, y1, T), [0, 1, 0], S.cut); };
    const m = new Mesh(), rim = new Mesh(), post = new Mesh(); let s = 0; for (const k of op) { k.a = Math.max(k.a, s); piece(m, s, k.a, 0, H); piece(m, k.a, k.b, 0, k.lo); piece(m, k.a, k.b, k.hi, H); s = k.b; } piece(m, s, w.len, 0, H);
    for (const [e, g] of [[0, tm], [w.len, tp]]) { const a = P(e, 0), b = P(e, 0, T); if (e) m.quad(b, a, [a[0], H, a[2]], [b[0], H, b[2]], g, S.cut); else m.quad(a, b, [b[0], H, b[2]], [a[0], H, a[2]], g, S.cut); } // the cut ends, seen when the next wall is gone
    { const a = ws[(i + n - 1) % n]; if (a.n[0] * w.t[0] + a.n[1] * w.t[1] > 0.02) { const q = [onWall(a, a.len, 0), onWall(a, a.len, -T), O[i], onWall(w, 0, -T)], v = (k, y) => [q[k][0], y, q[k][1]]; post.quad(v(0, H), v(3, H), v(2, H), v(1, H), [0, 1, 0], S.cut); post.quad(v(2, 0), v(1, 0), v(1, H), v(2, H), [-a.n[0], 0, -a.n[1]], S.trim); post.quad(v(3, 0), v(2, 0), v(2, H), v(3, H), B, S.trim); } } // the outer corner before this wall, there while both walls stand
    const edge = [[0, w.len]]; for (const k of op) if (k.lo < 8) { const l = edge.pop(); if (k.a - l[0] > 0.1) edge.push([l[0], k.a]); edge.push([k.b, l[1]]); }
    for (const [a, b] of edge) { piece(rim, a, b, 0, EDGE, true, R); if (b - a > 0.05) { if (a > 0.1) rim.quad(P(a, 0), P(a, EDGE), P(a, EDGE, T), P(a, 0, T), tm, S.cut); if (b < w.len - 0.1) rim.quad(P(b, EDGE), P(b, 0), P(b, 0, T), P(b, EDGE, T), tp, S.cut); if (b - a > 1) bar(rim, w, a, b, 0, 8, 0, 1.4, S.trim, { r: 0.5 }); } }
    base.quad(R(0, 0, T), R(w.len, 0, T), R(w.len, -9, T), R(0, -9, T), B, S.cut); for (const k of op) if (k.lo < 8) base.quad(P(k.a, 0), P(k.b, 0), P(k.b, 0, T), P(k.a, 0, T), [0, 1, 0], S.trim);
    const gl = new Mesh(); for (const { o, a, b, lo, hi } of op) {
      m.quad(P(a, lo), P(a, lo, T), P(a, hi, T), P(a, hi), tp, S.trim); m.quad(P(b, lo), P(b, hi), P(b, hi, T), P(b, lo, T), tm, S.trim); m.quad(P(b, hi), P(a, hi), P(a, hi, T), P(b, hi, T), [0, -1, 0], S.trim); if (lo > 0) m.quad(P(a, lo), P(b, lo), P(b, lo, T), P(a, lo, T), [0, 1, 0], S.trim);
      if (isWindow(o)) pane(m, gl, w, a, b, lo, hi, o); else { doorway(m, w, a, b, hi, o, room.low); if (!room.low) behind(hall, w, a - 60, b + 60, H, [N, tp, tm]); }
    }
    for (const f of room.fixed || []) if (f.wall === i && f.kind === 'radiator') radiator(m, w, f);
    if (deco) hang(m, w, i, deco, H); out.walls.push({ n: w.n, len: w.len, mesh: m.done(), edge: rim.done(), post: post.s.length ? post.done() : null, glass: gl.s.length ? gl.done() : null });
  });
  out.base = base.done(); out.hall = hall.s.length ? hall.done() : null; return out;
}
/* floor, back wall and sides of the hall behind a door, two metres deep */
function behind(m, w, a, b, H, [N, tp, tm]) {
  const P = (s, y, k) => { const q = onWall(w, s, -k); return [q[0], y, q[1]]; }, D = T + 190; m.quad(P(a, 0, T), P(b, 0, T), P(b, 0, D), P(a, 0, D), [0, 1, 0], S.floor); m.quad(P(b, H, T), P(a, H, T), P(a, H, D), P(b, H, D), [0, -1, 0], S.ceil);
  m.quad(P(a, 0, D), P(b, 0, D), P(b, H, D), P(a, H, D), N, S.trim); m.quad(P(a, 0, T), P(a, 0, D), P(a, H, D), P(a, H, T), tp, S.trim); m.quad(P(b, 0, T), P(b, H, T), P(b, H, D), P(b, 0, D), tm, S.trim); bar(m, w, a, b, 0, 8, -D, -D + 1.4, S.white, { r: 0.4 });
}
function radiator(m, w, f) { const n = Math.max(3, Math.round(f.w / 7)), c = f.w / n, h = Math.min(f.h || 60, 90), y = 12; for (let i = 0; i < n; i++) bar(m, w, f.at + c * i + 0.5, f.at + c * (i + 1) - 0.5, y, y + h, 3.2, 8.6, S.white, { r: 1.6, seg: 2 }); bar(m, w, f.at, f.at + f.w, y + 5, y + 8, 4, 7, S.white, { r: 0.6 }); bar(m, w, f.at, f.at + f.w, y + h - 8, y + h - 5, 4, 7, S.white, { r: 0.6 }); }
function pane(m, gl, w, a, b, lo, hi, o) {
  const f = 5, z = -8, n = Math.max(1, Math.round((b - a) / 85)); for (const [x0, x1, y0, y1] of [[a, a + f, lo, hi], [b - f, b, lo, hi], [a, b, lo, lo + f], [a, b, hi - f, hi]]) bar(m, w, x0, x1, y0, y1, z - 2.5, z + 2.5, S.trim, { r: 0.7 });
  for (let i = 1; i < n; i++) { const x = a + (b - a) * i / n; bar(m, w, x - 4, x + 4, lo, hi, z - 2.5, z + 2.5, S.trim, { r: 0.7 }); } const hx = n > 1 ? a + (b - a) / n : b - 2.5, hy = lo + (o.kind === 'window' ? (hi - lo) * 0.5 : Math.min(105, (hi - lo) * 0.5)); bar(m, w, hx - 1.2, hx + 1.2, hy - 3, hy + 3, z + 2, z + 4, S.steel, { r: 0.6 }); bar(m, w, hx - 0.9, hx + 0.9, hy - 11, hy + 1, z + 4, z + 6, S.steel, { r: 0.8 });
  if (o.kind === 'window') bar(m, w, a - 5, b + 5, lo - 2.6, lo + 0.4, -2, 8, S.trim, { r: 0.9 }); bar(gl, w, a + f, b - f, lo + f, hi - f, z - 0.4, z + 0.4, S.glass, { r: 0 });
}
function doorway(m, w, a, b, hi, o, low) {
  if (!low) for (const [x0, x1, y0, y1] of [[a - 6, a, 0, hi + 6], [b, b + 6, 0, hi + 6], [a, b, hi, hi + 6]]) bar(m, w, x0, x1, y0, y1, 0, 1.8, S.trim); if (o.kind === 'opening') return;
  const W = b - a, s = o.hinge === 'b' ? -1 : 1, inn = o.swing !== 'out';
  along(m, w, s > 0 ? a : b, 0.6, inn ? 0 : -T, () => { m.box(s * W / 2, 0, inn ? -2 : 2, W - 0.6, hi - 1, 4, S.door, { r: 0.4 }); for (const [y, h] of [[12, (hi - 40) * 0.42], [24 + (hi - 40) * 0.42, (hi - 40) * 0.52]]) for (const f of [2.1, -2.1]) m.box(s * W / 2, y, (inn ? -2 : 2) + f, W - 26, h, 0.8, S.door, { r: 0.3 }); if (hi > 110) for (const f of [1, -1]) { m.box(s * (W - 9), 98, (inn ? -2 : 2) + f * 4, 2, 2, 5, S.metal, { r: 0.7 }); m.box(s * (W - 14), 98, (inn ? -2 : 2) + f * 6, 12, 1.8, 1.8, S.metal, { r: 0.8 }); } }, (inn ? -72 : 72) * s);
}
/* cloth in folds: closed, a few millimetres thick */
function curtain(m, w, a, b, y0, y1, k) {
  const n = Math.max(14, Math.round((b - a) / 2)), f = (b - a) / 9.5, at = (i, t, z0) => { const u = i / n, p = u * f * 6.283, q = 3 * (0.72 + 0.28 * t), g = (a + b) / 2 + (b - a) * (u - 0.5) * (1 - 0.06 * t), z = k + z0 + q * Math.sin(p), l = q * Math.cos(p) * f * 6.283 / (b - a), e = Math.hypot(1, l), sg = z0 > 0 ? 1 : -1, c = onWall(w, g, z); return [[c[0], y0 + (y1 - y0) * (1 - t), c[1]], [(w.n[0] - w.t[0] * l) / e * sg, 0, (w.n[1] - w.t[1] * l) / e * sg]]; };
  for (const z of [0.5, -0.5]) { const R = []; for (let i = 0; i <= n; i++) R.push([at(i, 1, z), at(i, 0, z)]); if (z < 0) R.reverse(); m.skin(R, S.curtain); }
}
function hang(m, w, i, deco, H) {
  for (const c of deco.curtains) if (c.wall === i) { bar(m, w, c.a - 4, c.b + 4, c.top, c.top + 2.2, 7, 9.2, S.metal, { r: 1 }); curtain(m, w, c.a, c.a + c.stack, c.drop, c.top + 0.6, 8); curtain(m, w, c.b - c.stack, c.b, c.drop, c.top + 0.6, 8); }
  for (const p of deco.art) if (p.wall === i) along(m, w, p.at, p.y - p.h / 2, 1.4, () => { const g = Math.min(8, p.w * 0.12); m.box(0, 0, 0, p.w, p.h, 2.6, S.wood2, { r: 0.4 }); m.box(0, 1.4, 1, p.w - 2.8, p.h - 2.8, 0.8, S.white, { r: 0 }); const W = p.w - 2 * g, Q = p.h - 2 * g, u = i2 => (p.at * 7 + i2 * 13) % 5 / 5; m.box(0, g, 1.1, W, Q, 0.8, S.linen, { r: 0 }); m.at(W * (0.16 - 0.3 * u(1)), g + Q * 0.62, 1.4, () => m.lathe(0, 0, 0, [[0, 0], [W * 0.2, 0], [W * 0.2, 0.5], [0, 0.5]], S.cushA, 30), { x: 90 }); m.box(0, g, 1.3, W, Q * (0.2 + 0.12 * u(2)), 0.9, S.cushB, { r: 0 }); m.box(W * 0.2, g, 1.4, W * 0.6, Q * (0.34 + 0.12 * u(3)), 0.6, S.fabric2, { r: 0 }); });
}

/* a little homeliness, only where the walls are free: curtains beside windows, pictures over sofa, bed or sideboard */
export function decorate(room) {
  const ws = walls(room.poly), D = { accent: -1, curtains: [], art: [] }, solid = room.items.filter(i => !FLAT(i.kind)), wet = room.type === 'kitchen' || room.type === 'bath';
  const behind = it => { const a = it.r * RAD, f = [-Math.sin(a), Math.cos(a)]; let b = null, m = 25; ws.forEach(w => { if (f[0] * w.n[0] + f[1] * w.n[1] < 0.95) return; const d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - it.d / 2, at = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1]; if (d > -10 && d < m && at > 0 && at < w.len) { m = d; b = { w, at }; } }); return b; };
  const own = room.items.filter(i => i.kind === 'curtain'); // a curtain that the person has put there takes the place of ours
  if (!wet) for (const o of room.openings) if (isWindow(o)) {
    const w = ws[o.wall], m0 = onWall(w, o.at + o.w / 2, 10); if (own.some(i => Math.abs((i.x - w.a[0]) * w.n[0] + (i.y - w.a[1]) * w.n[1]) < 45 && Math.hypot(i.x - m0[0], i.y - m0[1]) < (o.w + i.w) / 2)) continue; const tall = solid.filter(i => i.h > 120).flatMap(parts), side = g => { let k = 0; for (; k < 30; k += 5) { const at = g < 0 ? o.at - k - 5 : o.at + o.w + k + 5; if (at < 3 || at > w.len - 3) break; const p = onWall(w, at, 8); if (tall.some(q => { const l = toLocal(q, p[0], p[1]); return Math.abs(l[0]) < q.w / 2 && Math.abs(l[1]) < q.d / 2; })) break; if (room.openings.some(x => x !== o && x.wall === o.wall && at > x.at - 6 && at < x.at + x.w + 6)) break; } return k; };
    const l = side(-1), r = side(1), c = onWall(w, o.at + o.w / 2, 12), block = solid.some(i => i.h > 40 && parts(i).some(q => overlap(q, { x: c[0], y: c[1], w: o.w + l + r, d: 20, r: facing(w.n) }) > 0)), top = Math.min(room.h - 5, o.sill + o.h + clamp((room.h - o.sill - o.h) * 0.5, 6, 22)), W = o.w + l + r;
    D.curtains.push({ wall: o.wall, a: o.at - l, b: o.at + o.w + r, top, drop: block && o.kind === 'window' ? Math.max(4, o.sill - 12) : 1.5, stack: clamp(W * 0.13, 12, 30) });
  }
  const art = it => {
    const b = behind(it); if (!b || D.art.some(a => a.wall === b.w.i)) return; const aw = Math.round(clamp(it.w * 0.6, 40, 140) / 5) * 5, two = aw > 105, w1 = two ? Math.round((aw - 8) / 2) : aw, h = Math.round(clamp(two ? w1 * 1.3 : w1 * 0.72, 30, Math.min(85, room.h - it.h - 45)) / 5) * 5, y = Math.max(150, it.h + 18 + h / 2), a0 = b.at - aw / 2 - 6, a1 = b.at + aw / 2 + 6;
    if (h < 28 || y + h / 2 > room.h - 12 || a0 < 5 || a1 > b.w.len - 5 || room.openings.some(o => o.wall === b.w.i && o.at - 28 < a1 && o.at + o.w + 28 > a0) || solid.some(q => q !== it && topOf(q) > y - h / 2 && parts(q).some(p => { const c = onWall(b.w, b.at, 10); return overlap(p, { x: c[0], y: c[1], w: aw + 10, d: 18, r: facing(b.w.n) }) > 0; }))) return;
    for (let i = 0; i < (two ? 2 : 1); i++) D.art.push({ wall: b.w.i, at: b.at + (two ? (i ? 1 : -1) * (w1 / 2 + 4) : 0), y, w: w1, h });
  };
  const main = solid.find(i => roleOf(i) === 'sofa') || solid.find(i => roleOf(i) === 'bed'); if (main) { const b = behind(main); if (b) D.accent = b.w.i; if (!wet) art(main); } if (!wet) for (const i of solid) if ((i.kind === 'sideboard' || i.kind === 'dresser' || i.kind === 'console') && D.art.length < 3) art(i);
  return D;
}
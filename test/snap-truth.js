/* Truth for the photo reader, part 1: furnished rooms drawn by the app's own painter, with a camera that is known exactly.
   rooms(n, seed) → plans; shoot(spec) → canvas. The pictures are written by snap-render.mjs. */
import { Painter } from '/js/three/gl.js';
import { clean, look, mul, free, walls, onWall, project, parts, upOf, topOf } from '/js/three/base.js';
import { STYLES, FLOORS, PAINTS } from '/js/three/style.js';
import { blank, furnishNow, TYPES } from '/js/starter.js';
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = Math.PI / 180;
export function matrix(e, yaw, pitch, roll, f, w, h) {
  const y = yaw * R, p = pitch * R, r = roll * R, d = [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], q = [Math.cos(y), 0, Math.sin(y)], u = [q[1] * d[2] - q[2] * d[1], q[2] * d[0] - q[0] * d[2], q[0] * d[1] - q[1] * d[0]], up = u.map((v, i) => v * Math.cos(r) + q[i] * Math.sin(r));
  return mul(new Float32Array([2 * f / w, 0, 0, 0, 0, 2 * f / h, 0, 0, 0, 0, -1.01, -1, 0, 0, -20.1, 0]), look(e, e.map((v, i) => v + d[i]), up));
}
/* would a person press the button here? One corner of the room is in the picture with its foot or its top, and nothing big stands right before the lens */
export function fair(s) {
  const f = s.f35 * Math.hypot(s.w, s.h) / 43.27, M = matrix(s.eye, s.yaw, s.pitch, s.roll, f, s.w, s.h), see = (x, y, z) => { const p = project(M, x, y, z); return p[2] > 20 && Math.abs(p[0]) < 0.94 && Math.abs(p[1]) < 0.97; }, C = s.room.poly.filter(c => see(c[0], 0, c[1]) || see(c[0], s.room.h, c[1])); if (!C.length) return false;
  const B = s.room.items.filter(i => i.h > 3).flatMap(i => parts(i).map(q => [q.x, q.y, q.w / 2, q.d / 2, q.r * R, upOf(i), topOf(i)])), W = walls(s.room.poly); for (const o of s.room.openings) if (o.kind === 'door' && o.swing !== 'out') { const w = W[o.wall], g = o.hinge === 'b' ? -1 : 1, h = onWall(w, g > 0 ? o.at : o.at + o.w), k = [w.t[0] * g * 0.31 + w.n[0] * 0.95, w.t[1] * g * 0.31 + w.n[1] * 0.95]; B.push([h[0] + k[0] * o.w / 2, h[1] + k[1] * o.w / 2, o.w / 2, 3, Math.atan2(k[1], k[0]), 0, o.h]); }
  const y = s.yaw * R, p = s.pitch * R, F = [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], X = [Math.cos(y), 0, Math.sin(y)], U = [X[1] * F[2] - X[2] * F[1], X[2] * F[0] - X[0] * F[2], X[0] * F[1] - X[1] * F[0]]; let near = 0, big = 0, n = 0;
  for (let a = -5; a <= 5; a++) for (let b = -4; b <= 4; b++) { const u = a / 5.5 * s.w / 2 / f, v = b / 4.5 * s.h / 2 / f, d = F.map((q, i) => q + X[i] * u + U[i] * v); let t = 1e9; for (const q of B) { const c = Math.cos(q[4]), e = Math.sin(q[4]), ox = (s.eye[0] - q[0]) * c + (s.eye[2] - q[1]) * e, oz = -(s.eye[0] - q[0]) * e + (s.eye[2] - q[1]) * c, dx = d[0] * c + d[2] * e, dz = -d[0] * e + d[2] * c; let t0 = 0, t1 = 1e9; for (const [o, k, lo, hi] of [[ox, dx, -q[2], q[2]], [oz, dz, -q[3], q[3]], [s.eye[1], d[1], q[5], q[6]]]) { let m = (lo - o) / k, z = (hi - o) / k; if (m > z) [m, z] = [z, m]; t0 = Math.max(t0, m); t1 = Math.min(t1, z); } if (t0 < t1) t = Math.min(t, t0); } n++; if (t < 90) near++; if (t < 1e8) big++; }
  return near / n < 0.14 && big / n < 0.72;
}
export function specs(n, seed) {
  const g = rng(seed), pick = a => a[Math.floor(g() * a.length)], uni = (a, b) => a + (b - a) * g(), out = []; let guard = 0;
  while (out.length < n && guard++ < n * 40) {
    const type = pick(['living', 'living', 'bedroom', 'bedroom', 'kids', 'office', 'dining', 'studio', 'kitchen', 'living']), W = Math.round(uni(270, 620)), D = Math.round(uni(250, 480)), r = blank(type, W, D); r.h = Math.round(uni(244, 310)); r.style = pick(Object.keys(STYLES)); r.floor = pick(Object.keys(FLOORS)); if (g() < 0.35) r.look = { w: pick(Object.values(PAINTS)) };
    if (g() < 0.4) r.openings.push({ id: 'w2', kind: g() < 0.4 ? 'balcony' : 'window', wall: 1, ...(g() < 0.5 ? { w: 120, h: 120, sill: 90 } : { w: 160, h: 215, sill: 0 }), at: uni(20, D - 190), hinge: 'a', swing: 'out' }); if (g() < 0.3) r.openings.push({ id: 'd3', kind: 'door', wall: 3, w: 80, h: 205, sill: 0, at: uni(10, D - 100), hinge: 'a', swing: 'out' });
    const a = furnishNow(r), P = a.plans.length ? pick(a.plans).items : a.small ? a.small.items : []; r.items = g() < 0.1 ? [] : P; const room = clean(r);
    const mode = g() < 0.5 ? 'corner' : g() < 0.75 ? 'wall' : 'free', port = g() < 0.4; let eye = null, yaw = 0;
    for (let k = 0; k < 30 && !eye; k++) {
      const c = Math.floor(g() * 4), o1 = uni(28, 45), o2 = uni(28, 45); let x, y;
      if (mode === 'corner') { x = c === 0 || c === 3 ? o1 : W - o1; y = c < 2 ? o2 : D - o2; const tx = W - x, ty = D - y; yaw = Math.atan2(tx - x, -(ty - y)) / R + uni(-10, 10); }
      else if (mode === 'wall') { const s = uni(0.25, 0.75); [x, y] = c === 0 ? [W * s, o1] : c === 1 ? [W - o1, D * s] : c === 2 ? [W * s, D - o1] : [o1, D * s]; yaw = [180, 270, 0, 90][c] + uni(-16, 16) + (s - 0.5) * (c === 0 || c === 1 && 0 ? 1 : 0) * 10; }
      else { x = uni(60, W - 60); y = uni(60, D - 60); const tx = W / 2 - x, ty = D / 2 - y; yaw = Math.atan2(tx, -ty) / R + uni(-20, 20); }
      if (free(room, x, y, 16) && !room.items.some(q => (q.h > 60) && Math.hypot(q.x - x, q.y - y) < 40 + Math.min(q.w, q.d) / 2)) eye = [x, uni(122, 172), y];
    }
    if (!eye) continue; const wide = g() < 0.18, f35 = wide ? pick([13, 14, 16]) : pick([24, 25, 26, 26, 26, 27, 28]), w = port ? 1200 : 1600, h = port ? 1600 : 1200, wide169 = g() < 0.12, H = wide169 && !port ? 900 : h;
    const q = { i: out.length, mode, type, room, eye, yaw: ((yaw % 360) + 360) % 360, pitch: uni(port ? -14 : -13, port ? 3 : 2), roll: uni(-2.5, 2.5), f35, w, h: H, alt: uni(20, 60), lamps: g() < 0.2 ? 1 : 0, tell: g() < 0.75 }; if (fair(q)) out.push(q);
  }
  return out;
}
export async function shoot(s) {
  const f = s.f35 * Math.hypot(s.w, s.h) / 43.27, M = matrix(s.eye, s.yaw, s.pitch, s.roll, f, s.w, s.h), cv = document.createElement('canvas'); cv.width = cv.height = 8; const p = new Painter(cv, {}); p.setRoom(s.room); p.setItems(s.room.items, new Map(s.room.items.map(i => [i.id, { x: i.x, y: i.y, r: i.r, k: 1, lift: 0 }]))); p.setLight({ alt: s.alt, lamps: s.lamps }); const c = await p.still({ M, eye: s.eye, roof: true }, s.w, s.h, 24); p.end(); return c;
}

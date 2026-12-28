/* How the rooms of one home lie to one another. Numbers only, and one drawing of them all.
   A place is [x, y, r]: the room is turned by r (0, 90, 180, 270 degrees) and the upper left corner of its inside lies at x, y of the home, in cm.
     turned(room, r)      the same room turned, its inside begins at 0, 0; .map(x, y) tells where a point of the room went
     settle(rooms, at)    a place for each room: what at(room) says, else where the drawing of the home had it, else beside the others; never one on another
     join(q, x, y, L)     the place near x, y where the room meets a door, a corner or a wall of its neighbours: { x, y, how } or null when it would lie on another room
     nearest(q, x, y, L)  the free place nearest to x, y
     doors(L)             the openings of each room so that a door between two rooms is there once: .flat for the plan, .deep for 3D
     drawHome(c, L, v, o) all rooms from above, a wall between two of them drawn once
     plate(e, o, s, m)    where the name of a room lies clear of its pieces, in cm of the turned room; e, if given, is put there (s = dots a cm, m = edge around the room in cm) */
import { bounds, walls, inside, onWall } from './geom.js';
import { T, outer, scene } from './draw.js';

const Q = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] }, dot = (a, b) => a[0] * b[0] + a[1] * b[1], isWin = o => o.kind === 'window' || o.kind === 'balcony';
export const quarter = r => Q[r] ? r : 0;
export function turned(room, r) { r = quarter(r); const [c, s] = Q[r], b = bounds(room.poly.map(([x, y]) => [x * c - y * s, x * s + y * c])), map = (x, y) => [x * c - y * s - b[0], x * s + y * c - b[1]]; return { ...room, poly: room.poly.map(p => map(p[0], p[1])), items: room.items.map(i => { const p = map(i.x, i.y); return { ...i, x: p[0], y: p[1], r: (i.r + r) % 360 }; }), map, turn: r }; }
/* one room in its place: r the person's room, q the turned one, at, ws its walls and big its outline in the home */
const big = (q, x, y) => outer(walls(q.poly), T / 2 - 0.5).map(p => [p[0] + x, p[1] + y]);
export const set = (r, at) => { const q = turned(r, at[2]); return { r, q, at: [at[0], at[1], q.turn], ws: walls(q.poly.map(p => [p[0] + at[0], p[1] + at[1]])), big: big(q, at[0], at[1]) }; };

const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), cuts = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0, within = (p, q) => { const w = walls(p).find(w => w.len > 3); if (!w) return false; const k = onWall(w, w.len / 2, 1); return inside(q, k[0], k[1]); };
export function clash(p, q) { const a = bounds(p), b = bounds(q); if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) return false; for (let i = 0; i < p.length; i++) for (let k = 0; k < q.length; k++) if (cuts(p[i], p[(i + 1) % p.length], q[k], q[(k + 1) % q.length])) return true; return within(p, q) || within(q, p); }
const free = (q, x, y, L) => { const p = big(q, x, y); return !L.some(o => clash(p, o.big)); };

export function join(q, x, y, L, D = 36) {
  const me = walls(q.poly.map(p => [p[0] + x, p[1] + y])).filter(w => w.len > 25), C = [], O = [[0, 0, 0, 'free']];
  for (const o of L) for (const v of o.ws) if (v.len > 25) for (const w of me) { if (dot(v.n, w.n) > -0.999) continue; const a = [w.a[0] - v.a[0], w.a[1] - v.a[1]], d = -T - dot(a, v.n), t = dot(a, v.t); if (Math.abs(d) <= D && Math.min(v.len, t) - Math.max(0, t - w.len) > 20 - D) C.push({ o, v, w, d, t }); } // t: where my wall begins on the other one; it runs the other way
  for (const c of C) {
    const { v, w, d, t } = c, add = (k, less, how) => { if (Math.min(v.len, t + k) - Math.max(0, t + k - w.len) > 20) O.push([v.n[0] * d + v.t[0] * k, v.n[1] * d + v.t[1] * k, less, how]); }; add(0, 0, 'wall'); for (const k of [w.len - t, v.len - t]) if (Math.abs(k) <= D) add(k, 8, 'wall');
    for (const e of C) if (Math.abs(dot(v.n, e.v.n)) < 0.05) O.push([v.n[0] * d + e.v.n[0] * e.d, v.n[1] * d + e.v.n[1] * e.d, 14, 'wall']);
    for (const m of c.o.q.openings) if (m.wall === v.i && !isWin(m)) for (const n of q.openings) if (n.wall === w.i && !isWin(n)) { const k = m.at + m.w / 2 - (t - n.at - n.w / 2); if (Math.abs(k) <= D * 1.6) add(k, 40, 'door'); }
  }
  O.sort((a, b) => Math.hypot(a[0], a[1]) - a[2] - Math.hypot(b[0], b[1]) + b[2] || 0); if (O.length > 1) O.push(O.splice(O.findIndex(o => o[3] === 'free'), 1)[0]); // what holds comes first
  for (const [dx, dy, , how] of O) if (free(q, x + dx, y + dy, L)) return { x: x + dx, y: y + dy, how }; return null;
}
export function nearest(q, x, y, L, D = 36) { for (let R = 0; R < 20000; R += Math.max(4, R * 0.12)) for (let i = 0; i < (R ? 16 : 1); i++) { const a = i * Math.PI / 8, u = x + Math.cos(a) * R, v = y + Math.sin(a) * R; if (free(q, u, v, L)) { const j = join(q, u, v, L, D); return j || { x: u, y: v, how: 'free' }; } } return { x, y, how: 'free' }; }

export function settle(rooms, at) {
  const L = [], rest = [], put = (r, p, D) => { const q = turned(r, p[2]), n = free(q, p[0], p[1], L) ? { x: p[0], y: p[1] } : nearest(q, p[0], p[1], L, D); L.push(set(r, [n.x, n.y, q.turn])); };
  for (const r of rooms) { const p = at(r); if (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) put(r, [p[0], p[1], quarter(p[2])]); else rest.push(r); }
  /* rooms that came from one drawing of a home lie as they did there */
  const known = rest.filter(r => r.home && r.place), one = known.length > 1 && !L.length ? known.filter(r => r.home === known[0].home) : []; for (const r of one) { const b = bounds(r.poly); put(r, [r.place[0] + b[0], r.place[1] + b[1], 0], 24); }
  const row = rest.filter(r => !one.includes(r)); if (row.length) { const A = L.flatMap(o => o.big), b = A.length ? bounds(A) : [0, 0, 0, -90], size = r => { const k = bounds(r.poly); return [k[2] - k[0], k[3] - k[1]]; }, W = Math.max(b[2] - b[0], ...row.map(r => size(r)[0]), Math.sqrt(row.reduce((s, r) => s + (size(r)[0] + 90) * (size(r)[1] + 90), 0)) * 1.05); let x = b[0], y = b[3] + 90, h = 0; for (const r of row) { const [w, d] = size(r); if (x > b[0] && x + w > b[0] + W) { x = b[0]; y += h + 90; h = 0; } put(r, [x, y, 0], 0); x += w + 90; h = Math.max(h, d); } }
  return rooms.map(r => L.find(o => o.r === r));
}

/* a door between two rooms belongs to both. The first room keeps it with its leaf; the other one has only the hole */
export function doors(L) {
  const F = L.map(o => o.q.openings.slice()), E = L.map(o => o.q.openings.slice());
  L.forEach((o, i) => { for (const m of o.q.openings) { if (isWin(m) || !F[i].includes(m)) continue; const v = o.ws[m.wall], a = onWall(v, m.at), b = onWall(v, m.at + m.w); L.forEach((p, k) => { if (k === i) return; for (const w of p.ws) { if (dot(v.n, w.n) > -0.999 || Math.abs(dot([w.a[0] - v.a[0], w.a[1] - v.a[1]], v.n) + T) > 2.5) continue; const s = dot([b[0] - w.a[0], b[1] - w.a[1]], w.t), e = dot([a[0] - w.a[0], a[1] - w.a[1]], w.t); if (s < -2 || e > w.len + 2) continue; const same = E[k].filter(n => n.wall === w.i && !isWin(n) && n.at < e - m.w / 2 && n.at + n.w > s + m.w / 2); if (k < i && same.some(n => F[k].includes(n))) continue; F[k] = F[k].filter(n => !same.includes(n)); E[k] = E[k].filter(n => !same.includes(n) && !(n.wall === w.i && n.at < e && n.at + n.w > s)).concat({ ...m, id: 'x' + m.id, wall: w.i, at: Math.max(0, s), w: Math.min(e, w.len) - Math.max(0, s), kind: 'opening' }); } }); } });
  return L.map((o, i) => ({ flat: F[i], deep: E[i] }));
}

export function plate(e, o, s, m) {
  const P = o.q.poly, b = bounds(P), n = e ? e.textContent.length : 6, w = (n * 8.6 + 18) / s, d = 26 / s, B = o.q.items.filter(i => i.kind !== 'rug').map(i => { const a = i.r * Math.PI / 180, x = Math.abs(Math.cos(a)) * i.w / 2 + Math.abs(Math.sin(a)) * i.d / 2, y = Math.abs(Math.sin(a)) * i.w / 2 + Math.abs(Math.cos(a)) * i.d / 2; return [i.x - x, i.y - y, i.x + x, i.y + y]; }), key = [s.toFixed(3), n, B.length, o.q.turn].join(); let best = o.name && o.name.key === key ? o.name.at : null;
  if (!best) { let v = 1e9; const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], g = Math.max(12, Math.min(b[2] - b[0], b[3] - b[1]) / 12); for (let y = b[1] + d / 2 + 3; y <= b[3] - d / 2; y += g) for (let x = b[0] + Math.min(w / 2 + 3, (b[2] - b[0]) / 2); x <= Math.max(c[0], b[2] - w / 2); x += g) { const out = [[-1, -1], [1, -1], [1, 1], [-1, 1]].filter(([i, k]) => !inside(P, x + i * w / 2, y + k * d / 2)).length, k = out * w * d + B.reduce((a, q) => a + Math.max(0, Math.min(q[2], x + w / 2) - Math.max(q[0], x - w / 2)) * Math.max(0, Math.min(q[3], y + d / 2) - Math.max(q[1], y - d / 2)), 0) * 1.5 + Math.hypot(x - c[0], y - c[1]) * d * 0.05; if (k < v) { v = k; best = [x, y]; } } best = best || c; o.name = { key, at: best }; }
  if (e) { e.style.left = (best[0] + m) * s + 'px'; e.style.top = (best[1] + m) * s + 'px'; } return best;
}

/* v = { s, x, y }. o: dark, dpr, skip (id of a piece that is in the hand), from (its room), only (one room), but (all but this one) */
export function drawHome(c, L, v, o = {}) {
  const D = doors(L), M = L.map((e, i) => [e, { ...e.q, floor: e.q.floor || 'oak', style: e.q.style || 'shutter', openings: D[i].flat }]).filter(([e]) => o.only ? e.r === o.only : e.r !== o.but); for (const part of [1, 2, 3]) for (const [e, q] of M) scene(c, q, { s: v.s, x: v.x + e.at[0] * v.s, y: v.y + e.at[1] * v.s }, { dark: o.dark, dpr: o.dpr, part, skip: o.from === e.r ? o.skip : null });
}

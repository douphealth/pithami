import { headroom } from './clearance.js';
/* Quick answers for the finger: plain functions, no DOM, under 2 ms. No function changes the room it gets; each returns a new one. */
import { walls, onWall, bounds, clamp, facing, front, toLocal, toWorld, corners, overlap, outside, swingHit, reach, through, nearest, dist, turn, angleDiff, square, inside, cs, EPS } from './geom.js';
import { KINDS, PICK, OPEN, make, newId, parts, role, flat, mayShare } from './catalog.js';
export { KINDS, PICK, OPEN, make };

export const rectRoom = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
/* the room a new visitor sees: 4.20 x 3.40, a guessed door, no window */
export const firstRoom = (w = 420, d = 340) => ({ v: 2, id: newId('m'), name: '', type: 'living', poly: rectRoom(w, d), h: 270, guess: { size: true, height: true, door: true, window: true }, openings: [{ id: 'd1', kind: 'door', wall: 2, at: 8, ...OPEN.door, hinge: 'b', swing: 'in' }], items: [], fixed: [], style: '', floor: '' });
const copy = r => ({ ...r, guess: { ...(r.guess || {}) }, openings: (r.openings || []).map(o => ({ ...o })), items: (r.items || []).map(i => ({ ...i })) });

/* ---------- doors ---------- */
export const isDoor = o => o.kind !== 'window';
/* the leaves that swing into the room, [{ p hinge, u along the wall, n into the room, R width }]. Wide balcony doors have two. */
export function leaves(room, o, ws = walls(room.poly)) {
  const w = ws[o.wall]; if (!w || o.swing !== 'in' || o.kind !== 'door' && o.kind !== 'balcony') return [];
  const L = side => ({ p: onWall(w, side === 'b' ? o.at + o.w : o.at), u: side === 'b' ? [-w.t[0], -w.t[1]] : w.t, n: w.n, R: o.w }); if (o.w <= 110) return [L(o.hinge)]; return [{ ...L('a'), R: o.w / 2 }, { ...L('b'), R: o.w / 2 }];
}
/* the floor that must stay free before a way that has no leaf swinging in: its width, 60 deep */
export function entry(room, o, ws = walls(room.poly)) { const w = ws[o.wall]; if (!w || !isDoor(o) || leaves(room, o, ws).length) return null; const c = onWall(w, o.at + o.w / 2, 30); return { x: c[0], y: c[1], w: o.w, d: 60, r: facing(w.n) }; }
export function doorHit(room, o, q, ws) { const L = leaves(room, o, ws); if (L.length) return Math.max(...L.map(l => swingHit(l, q))); const e = entry(room, o, ws); return e ? overlap(e, q) : 0; }

/* what a piece really runs into: [{ with: id | 'wall' | 'door', cm, door: id }], deepest first */
export function blocked(room, item) {
  const ws = walls(room.poly), P = parts(item), out = [], add = (k, cm, o) => { if (cm > EPS) out.push({ with: k, cm: Math.round(cm * 10) / 10, ...o }); };
  const height = headroom(room, item);
  if (height.state === 'no') out.push({ with: 'ceiling', cm: -height.gap });
  add('wall', Math.max(...P.map(q => outside(room.poly, ws, q)))); if (flat(item)) return out;
  for (const o of room.openings) if (isDoor(o)) add('door', Math.max(...P.map(q => doorHit(room, o, q, ws))), { door: o.id });
  for (const b of room.items) if (b.id !== item.id && !mayShare(item, b)) { let m = 0; for (const p of P) for (const q of parts(b)) m = Math.max(m, overlap(p, q)); add(b.id, m); }
  return out.sort((a, b) => b.cm - a.cm);
}

/* the solid edges of a room as [from, to, id | 'wall'] */
export function edges(room, skip = () => false, ws = walls(room.poly)) { const E = ws.map(w => [w.a, w.b, 'wall']); for (const b of room.items) if (!flat(b) && !skip(b)) for (const q of parts(b)) { const C = corners(q); for (let i = 0; i < 4; i++) E.push([C[i], C[(i + 1) % 4], b.id]); } return E; }
/* first thing met when a face (2 x wide, half in front of q, looking along q's front) moves forward: { cm, a, b, to } or null */
export function ahead(q, half, wide, E) {
  let best = 1e9, x0 = 0, x1 = 0, to = null; const [c, s] = cs(q.r), loc = p => { const dx = p[0] - q.x, dy = p[1] - q.y; return [dx * c + dy * s, dy * c - dx * s]; };
  for (const [a, b, name] of E) {
    let p = loc(a), e = loc(b); if (p[1] < half - 0.05 && e[1] < half - 0.05) continue; if (p[0] > e[0]) [p, e] = [e, p]; if (e[0] <= 0.05 - wide || p[0] >= wide - 0.05) continue;
    let l = Math.max(p[0], -wide), r = Math.min(e[0], wide), yl, yr; if (e[0] - p[0] < 1e-6) { yl = Math.min(p[1], e[1]); yr = Math.max(p[1], e[1]); } else { const k = (e[1] - p[1]) / (e[0] - p[0]); yl = p[1] + k * (l - p[0]); yr = p[1] + k * (r - p[0]); }
    const lo = Math.min(yl, yr), hi = Math.max(yl, yr), y = Math.max(half, lo); if (hi < half - 0.05 || hi < half + EPS && lo < half - EPS || y > best + 1e-6) continue; if (hi - lo > 1e-6) { if (yl < yr) r = l; else l = r; }
    if (y < best - 1e-6 || name !== to) { best = y; x0 = l; x1 = r; to = name; } else { x0 = Math.min(x0, l); x1 = Math.max(x1, r); }
  }
  if (to === null) return null; const m = (x0 + x1) / 2; return { cm: best - half, a: toWorld(q, m, half), b: toWorld(q, m, best), to };
}
/* free way from each side of a piece, square to that side: { n, e, s, w } (up, right, down, left on the page), each { cm, a, b, to: id | 'wall' }.
   A turned piece gives each of its sides the name of the nearest direction. What may share its floor (a rug, a chair pushed under a table) does not count. */
export function gaps(room, id) {
  const it = typeof id === 'string' ? room.items.find(i => i.id === id) : id, out = {}; if (!it) return null; const k = Math.round(turn(it.r) / 90), E = edges(room, b => b.id === it.id || mayShare(it, b));
  for (let s = 0; s < 4; s++) { const g = ahead({ x: it.x, y: it.y, r: turn(it.r + s * 90 + 180) }, (s % 2 ? it.w : it.d) / 2, (s % 2 ? it.d : it.w) / 2, E); if (g) out['nesw'[(k + s) % 4]] = g; } return out;
}
/* push a piece back inside the room (small steps out of every wall it crosses) */
export function pushIn(room, it, ws = walls(room.poly)) {
  for (let k = 0; k < 14; k++) {
    let far = 0, W = null; for (const q of parts(it)) for (const w of ws) { if (!through(w.a, w.b, q, 1e-6)) continue; const e = reach(q, w.n) - ((q.x - w.a[0]) * w.n[0] + (q.y - w.a[1]) * w.n[1]); if (e > far + 1e-7 && e < 2 * reach(q, w.n) + 1e-6) { far = e; W = w; } }
    if (!W) { if (inside(room.poly, it.x, it.y)) return true; let d = 1e9, c = null; for (const w of ws) { const p = nearest(w.a, w.b, it.x, it.y), e = dist(p, [it.x, it.y]); if (e < d) { d = e; c = [p, w]; } } it.x = c[0][0] + c[1].n[0]; it.y = c[0][1] + c[1].n[1]; continue; }
    it.x += W.n[0] * far; it.y += W.n[1] * far;
  }
  return parts(it).every(q => outside(room.poly, ws, q) < EPS);
}

/* where a dragged piece should land: { x, y, r, to: [wall number | piece id] }. It turns its back to a wall it comes close to, sits flush at walls,
   corners and neighbours, and lines up with their middles. pull = how many cm away it is caught (give fewer when zoomed in). */
export function snap(room, id, x, y, pull = 12, autoTurn = true) {
  const base = typeof id === 'string' ? room.items.find(i => i.id === id) : id; if (!base) return null; const ws = walls(room.poly); if (!inside(room.poly, x, y)) { let m = 1e9, p; for (const w of ws) { const c = nearest(w.a, w.b, x, y), d = dist(c, [x, y]); if (d < m) { m = d; p = onWall(w, clamp(dist(w.a, c), 0.5, w.len - 0.5), 0.5); } } [x, y] = p; } const it = { ...base, x, y }, k = KINDS[it.kind], to = [];
  if (autoTurn && k.back) { let best = null, bs = 1e9; for (const w of ws) { const s = (x - w.a[0]) * w.t[0] + (y - w.a[1]) * w.t[1], d = (x - w.a[0]) * w.n[0] + (y - w.a[1]) * w.n[1]; if (s < 0 || s > w.len || d > it.d / 2 + pull || d < -60 || w.len < it.w * 0.6) continue; const v = d - (angleDiff(facing(w.n), it.r) < 1 ? 14 : 0); if (v < bs) { bs = v; best = w; } } if (best) it.r = facing(best.n); }
  for (let n = 0; n < 2; n++) for (const w of ws) { // walls
    const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1], along = reach(it, w.t), g = d - reach(it, w.n); if (s < -along + 1 || s > w.len + along - 1 || d < -60 || g > pull || g < -2 * reach(it, w.n)) continue;
    const c = Math.abs(w.n[0] * front(it.r)[0] + w.n[1] * front(it.r)[1]); if (c > 0.001 && c < 0.999 && g > 0) continue; it.x -= w.n[0] * g; it.y -= w.n[1] * g; if (!to.includes(w.i)) to.push(w.i);
  }
  if (!flat(it)) { // neighbours, in the axes of the piece; an axis that a wall already holds stays
    const [ax, ay] = [[...front(it.r - 90)], front(it.r)], held = v => to.some(i => typeof i === 'number' && Math.abs(ws[i].n[0] * v[0] + ws[i].n[1] * v[1]) > 0.7); let bx = null, by = null;
    const take = (cur, d, o, lim) => Math.abs(d) <= lim && (!cur || Math.abs(d) - (lim === pull ? 100 : 0) < cur.v) ? { d, o, v: Math.abs(d) - (lim === pull ? 100 : 0) } : cur;
    for (const o of room.items) { if (o.id === it.id || flat(o) || mayShare(it, o) || !square(o.r - it.r)) continue; const l = toLocal(it, o.x, o.y), sw = Math.round(turn(o.r - it.r) / 90) % 2, hw = (sw ? o.d : o.w) / 2, hd = (sw ? o.w : o.d) / 2, W = it.w / 2 + hw, D = it.d / 2 + hd;
      if (!held(ax) && Math.abs(l[1]) < D - 1) bx = take(bx, l[0] - Math.sign(l[0] || 1) * W, o.id, pull); if (!held(ay) && Math.abs(l[0]) < W - 1) by = take(by, l[1] - Math.sign(l[1] || 1) * D, o.id, pull);
      if (Math.abs(l[1]) < D + 260 && !held(ax) && Math.abs(l[0]) < W) for (const d of [l[0], l[0] - hw + it.w / 2, l[0] + hw - it.w / 2]) bx = take(bx, d, o.id, pull / 2); if (Math.abs(l[0]) < W + 60 && !held(ay) && Math.abs(l[1]) < D) for (const d of [l[1], l[1] - hd + it.d / 2, l[1] + hd - it.d / 2]) by = take(by, d, o.id, pull / 2);
    }
    if (bx && by && bx.v < 0 && by.v < 0 && bx.o === by.o) { if (Math.abs(bx.d) < Math.abs(by.d)) by = null; else bx = null; }
    for (const [b, v] of [[bx, ax], [by, ay]]) if (b) { const t = { ...it, x: it.x + v[0] * b.d, y: it.y + v[1] * b.d }; if (parts(t).every(q => outside(room.poly, ws, q) < EPS) || outside(room.poly, ws, it) > EPS) { it.x = t.x; it.y = t.y; if (!to.includes(b.o)) to.push(b.o); } }
  }
  pushIn(room, it, ws); return { x: it.x, y: it.y, r: it.r, to };
}

/* ---------- the room changes ---------- */
/* the same room with other corners (same number of corners). Doors and windows keep their distance from the nearer corner, pieces from the nearer wall. */
export function reshape(room, poly) {
  const r = copy(room), A = bounds(room.poly), B = bounds(poly), W0 = walls(room.poly), W1 = walls(poly); r.poly = poly.map(p => p.slice());
  for (const L of [r.openings, r.fixed = (r.fixed || []).map(f => ({ ...f }))]) for (const o of L) { const a = W0[o.wall], b = W1[o.wall] || W1[o.wall = 0]; if (!a) continue; const end = a.len - o.at - o.w; let at = Math.min(o.at, end) < 60 ? (o.at <= end ? o.at : b.len - end - o.w) : (o.at + o.w / 2) / a.len * b.len - o.w / 2; at = Math.round(at * 10) / 10; o.w = Math.min(o.w, b.len); o.at = clamp(at, 0, b.len - o.w); }
  /* doors first, then the rest: whoever would lie on another one takes the nearest free stretch of the wall */
  const put = []; for (const o of r.openings.slice().sort((a, b) => isDoor(b) - isDoor(a))) { const free = v => W1[o.wall] ? slot({ openings: put }, W1[o.wall], o.w, v, o.id) : null, at = free(o.at), v = Math.round(at * 10) / 10; if (at !== null) o.at = Math.abs(free(v) - v) < 1e-6 ? v : at; put.push(o); } // a round number, unless it would reach past the wall or into the next one
  for (const it of r.items) {
    const v = [it.x, it.y]; for (const k of [0, 1]) { const e = reach(it, k ? [0, 1] : [1, 0]), lo = v[k] - e - A[k], hi = A[k + 2] - v[k] - e, n0 = B[k], n1 = B[k + 2]; if (Math.min(Math.abs(lo), Math.abs(hi)) < 40) v[k] = Math.abs(lo) <= Math.abs(hi) ? n0 + lo + e : n1 - hi - e; else v[k] = n0 + (v[k] - A[k]) / ((A[k + 2] - A[k]) || 1) * (n1 - n0), v[k] = Math.round(v[k] * 10) / 10; v[k] = 2 * e > n1 - n0 ? (n0 + n1) / 2 : clamp(v[k], n0 + e, n1 - e); }
    it.x = v[0]; it.y = v[1]; if (poly.length !== 4 || W1.some(w => Math.abs(w.n[0] * w.n[1]) > 1e-6)) { const s = { ...it }; if (pushIn(r, s, W1)) { it.x = s.x; it.y = s.y; } }
  }
  return r;
}
/* new length and width; other shapes are stretched. While digits are typed, always start from the room as it was before typing. */
export function setSize(room, w, d) { w = clamp(+w || 0, 50, 3000); d = clamp(+d || 0, 50, 3000); const b = bounds(room.poly), fx = w / (b[2] - b[0]), fy = d / (b[3] - b[1]); return reshape(room, room.poly.map(p => [(p[0] - b[0]) * fx, (p[1] - b[1]) * fy].map(v => Math.round(v * 100) / 100))); }

/* the free place on a wall nearest to "at" for something w wide */
function slot(room, w, wide, at, skip) {
  const L = room.openings.filter(o => o.wall === w.i && o.id !== skip).sort((a, b) => a.at - b.at); let p = 0, best = null, m = 1e9; for (const o of L.concat({ at: w.len, w: 0 })) { if (o.at - p >= wide - 1e-6) { const c = clamp(at, p, o.at - wide), v = Math.abs(c - at); if (v < m) { m = v; best = c; } } p = Math.max(p, o.at + o.w); } return best;
}
function sit(room, o, x, y, skip) { // put opening o on the wall nearest to the point
  const near = walls(room.poly).map(w => ({ w, p: nearest(w.a, w.b, x, y) })).map(q => ({ ...q, m: dist(q.p, [x, y]) })).sort((a, b) => a.m - b.m);
  for (const wide of skip ? [o.w] : [o.w, 70, 50]) if (wide <= o.w) for (const { w, p } of near) { const at = slot(room, w, wide, dist(w.a, p) - wide / 2, skip); if (at === null) continue; o.wall = w.i; o.w = wide; o.at = [at < 6 ? 0 : w.len - at - wide < 6 ? w.len - wide : Math.round(at), at].find(v => Math.abs(slot(room, w, wide, v, skip) - v) < 1e-6); return true; } return false;
}
/* a door, window, balcony door or opening where the finger tapped. The first real one takes the place of the guessed one. */
export function addOpening(room, kind, x, y) {
  const r = copy(room), g = kind === 'door' || kind === 'opening' ? 'door' : 'window', D = OPEN[kind] || OPEN.door, o = { id: newId('o'), kind: OPEN[kind] ? kind : 'door', wall: 0, at: 0, w: D.w, h: Math.min(D.h, r.h - D.sill), sill: D.sill, hinge: 'a', swing: kind === 'door' || kind === 'balcony' ? 'in' : 'out' };
  if (r.guess[g]) r.openings = r.openings.filter(q => (q.kind === 'door' || q.kind === 'opening') !== (g === 'door')); r.guess[g] = false; if (!sit(r, o, x, y)) return r; const w = walls(r.poly)[o.wall]; if (o.at + o.w / 2 > w.len / 2) o.hinge = 'b'; r.openings.push(o); return r;
}
export function moveOpening(room, id, x, y) { const r = copy(room), o = r.openings.find(q => q.id === id); if (o) sit(r, o, x, y, id); return r; }
/* four states of a door: opens in left, in right, out left, out right. A balcony door: opens in, or not into the room (sliding). */
export function flipDoor(room, id) {
  const r = copy(room), o = r.openings.find(q => q.id === id); if (!o || o.kind !== 'door' && o.kind !== 'balcony') return r; const i = o.swing === 'in';
  if (o.kind === 'balcony' && o.w > 110) o.swing = i ? 'out' : 'in'; else if (o.hinge !== 'b') o.hinge = 'b'; else { o.hinge = 'a'; o.swing = i ? 'out' : 'in'; } r.guess.door = o.kind === 'door' ? false : r.guess.door; return r;
}

/* What a sensible person would do with furniture, as points: 0 is right, more is worse. Only for choosing between places that are possible;
   none of these points is ever shown. single() looks at one piece in the room, pair() at two pieces together, spots() lists places worth trying. */
import { front, facing, toLocal, toWorld, onWall, overlap, outside, swingHit, reach, angleDiff, clamp, dist, turn, inside, square, corners, nearest } from './geom.js';
import { KINDS, role, flat, parts, zones, chairs, mayShare, mayStandBefore, useOf } from './catalog.js';
import { entry, pushIn } from './fit.js';

const over = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0), loner = v => v > 2 && v < 45 ? (v < 30 ? 1 : (45 - v) / 15) : 0; // 1 = a gap that only collects dust
/* how a piece stands to the walls: free cm behind, on both sides, and what window is behind it */
export function stance(sc, it) {
  const f = front(it.r), S = { back: 1e9, l: 1e9, r: 1e9, wall: null, win: 0, winNear: 1e9, sill: 0 };
  for (const w of sc.ws) {
    const dx = it.x - w.a[0], dy = it.y - w.a[1], s = dx * w.t[0] + dy * w.t[1], d = dx * w.n[0] + dy * w.n[1]; if (d < 0) continue; const c = f[0] * w.n[0] + f[1] * w.n[1];
    if (c > 0.9999) { const h = it.w / 2; if (over(s - h, s + h, 0, w.len) < it.w * 0.7) continue; const g = d - it.d / 2; if (g >= S.back) continue; S.back = g; S.wall = w; S.at = s; S.win = 0; S.winNear = 1e9; for (const G of sc.glass) if (G.w === w) { const v = over(s - h, s + h, G.o.at, G.o.at + G.o.w); if (v > 5) { S.win = v; S.sill = G.o.kind === 'balcony' ? 0 : G.o.sill; } else S.winNear = Math.min(S.winNear, -v); } }
    else if (Math.abs(c) < 0.01) { const h = it.d / 2; if (over(s - h, s + h, 0, w.len) < 5) continue; const g = d - it.w / 2, k = f[1] * w.n[0] - f[0] * w.n[1] > 0 ? 'l' : 'r'; if (g < S[k]) S[k] = g; }
  } return S;
}
export function single(sc, it) {
  const R = role(it), k = KINDS[it.kind], S = stance(sc, it), side = Math.min(S.l, S.r); let p = 0; const dust = loner(S.l) + loner(S.r);
  if (R === 'bed') { if (S.back > 2) p += 45; if (S.win && S.back < 60) p += S.sill < 40 ? 30 : 7; if (it.w >= 120) for (const g of [S.l, S.r]) p += g < 3 ? 10 : g < 60 ? 14 : g < 75 ? 2 : 0; else p += side < 3 ? 0 : 2 + dust * 8; for (const d of sc.doors) if (dist(d.m, [it.x, it.y]) < 150) p += 4; return p; }
  if (R === 'sofa') { p += S.back <= 2 ? 0 : S.back < 75 ? 16 : 7; p += dust * 4; if (S.win && S.back < 40) p += it.h > S.sill + 5 ? 9 : 1.5; if (S.wall) p += Math.abs(S.at - S.wall.len / 2) * 0.012; if (sc.main) { const l = toLocal(it, sc.main.m[0], sc.main.m[1]); if (l[1] < -it.d / 2 - 20 && S.back > 40) p += 6; } return p; }
  if (R === 'tv') { if (S.back > 2) p += 40; if (S.win) p += 10; const f = front(it.r); for (const G of sc.glass) if (f[0] * G.w.n[0] + f[1] * G.w.n[1] < -0.9) p += 2.5; return p + dust * 4 + (S.wall ? Math.abs(S.at - S.wall.len / 2) * 0.006 : 0); }
  if (R === 'desk') { if (S.back > 2) p += 16; if (it.kind === 'cornerdesk' && (it.flip ? S.l : S.r) > 2) p += 20; p += dust * 4; let m = 1e9, a = 0; const f = front(it.r); for (const G of sc.glass) { const d = dist(G.m, [it.x, it.y]), c = f[0] * G.w.n[0] + f[1] * G.w.n[1]; if (d < m) { m = d; a = c > 0.7 ? 1.5 : c < -0.7 ? 5 : 0; } } if (m < 1e9) p += clamp((m - 90) * 0.035, 0, 9) + a; if (S.win && it.h > S.sill + 4) p += 5; for (const d of sc.doors) if (dist(d.m, [it.x, it.y]) < 130) p += 2; return p; }
  if (R === 'table') { let m = 1e9; for (const w of sc.ws) { const d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - reach(it, w.n), s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1]; if (s < 0 || s > w.len || d < -1) continue; if (d < m) m = d; p += loner(d) * 7; } for (const G of sc.glass) p += Math.min(4, dist(G.m, [it.x, it.y]) * 0.008) / sc.glass.length; return p; }
  if (R === 'wall') { if (S.back > 2) p += 40; p += dust * 6; if (S.win) p += it.h > S.sill + 10 ? 30 : 3; else if (k.tall && S.winNear < 25) p += 3; if (k.tall || it.w > 100) p += side < 2 ? -2 : 1; else if (S.wall) p += side < 2 ? 0 : Math.min(3, Math.abs(S.at - S.wall.len / 2) * 0.02); if (k.tall) for (const d of sc.doors) if (d !== sc.main && dist(d.m, [it.x, it.y]) < 90) p += 1; return p; }
  if (R === 'small') { let c = 1e9; for (const q of sc.poly) c = Math.min(c, dist(q, [it.x, it.y])); return clamp((c - it.w) * 0.06, 0, 7); }
  if (R === 'free' || R === 'chair') { let m = 1e9; for (const w of sc.ws) { const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - reach(it, w.n); if (s > 0 && s < w.len && d > -1) m = Math.min(m, d); } if (R === 'chair') return loner(m) * 3 + (S.back < 40 ? 0 : 3); return S.back <= 2 ? dust * 4 : m <= 2 ? 3 : 10; }
  return 0;
}
const FAMILY = { 'chair sofa': 1, 'coffee sofa': 1, 'chair coffee': 1, 'chair chair': 1, 'bed night': 1, 'coffee pouf': 1, 'pouf sofa': 1, 'chair pouf': 1, 'seat table': 1, 'desk seat': 1 };
export function apart(a, b) { if (square(a.r) && square(b.r)) { const A = reach(a, [1, 0]), B = reach(b, [1, 0]), C = reach(a, [0, 1]), D = reach(b, [0, 1]); return Math.hypot(Math.max(0, Math.abs(a.x - b.x) - A - B), Math.max(0, Math.abs(a.y - b.y) - C - D)); } let m = 1e9; for (const [p, q] of [[a, b], [b, a]]) { const C = corners(q); for (const c of corners(p)) for (let i = 0; i < 4; i++) { const n = nearest(C[i], C[(i + 1) % 4], c[0], c[1]); m = Math.min(m, dist(n, c)); } } return m; }
export function pair(a, b) {
  let A = role(a), B = role(b); if (A > B) { [a, b] = [b, a]; [A, B] = [B, A]; } const key = A + ' ' + B; if (A === 'rug' || B === 'rug') return 0; let p = 0;
  if (key === 'sofa tv' || key === 'bed tv') {
    const s = a, t = b, l = toLocal(s, t.x, t.y), eye = A === 'sofa' ? l[1] - s.d / 2 + 45 : l[1], off = Math.abs(l[0]), k = A === 'sofa' ? 1 : 0.25, face = angleDiff(s.r, t.r); p += k * (face > 170 ? 0 : face > 80 ? 24 : 45); if (l[1] < 0) p += 40 * k; else if (face > 170) p += k * (Math.min(30, off * 0.09) + (eye < 170 ? (170 - eye) * 0.16 : eye > 400 ? (eye - 400) * 0.05 : 0)); if (A === 'sofa') return p;
  }
  if (key === 'coffee sofa') { const l = toLocal(b, a.x, a.y), t = angleDiff(a.r, b.r) % 180, cross = t > 45 && t < 135, base = b.kind === 'corner' ? -b.d / 2 + Math.min(95, b.d * 0.6) : b.d / 2, g = l[1] - base - (cross ? a.w : a.d) / 2, x = b.kind === 'corner' ? (b.flip ? 1 : -1) * Math.min(95, b.w * 0.42) / 2 : 0; return Math.min(26, Math.abs(g - 42) * 0.4 + Math.abs(l[0] - x) * 0.14 + (cross ? 4 : 0)); }
  if (key === 'chair sofa') { const l = toLocal(b, a.x, a.y), d = Math.hypot(l[0], l[1]) || 1, f = front(a.r), tx = toWorld(b, 0, b.d / 2 + 45), v = [tx[0] - a.x, tx[1] - a.y], c = (v[0] * f[0] + v[1] * f[1]) / (Math.hypot(v[0], v[1]) || 1); return Math.min(16, clamp((d - 280) * 0.07, 0, 14) + clamp((130 - d) * 0.1, 0, 8) + 7 * (1 - c) + (l[1] < -10 ? 8 : 0)); }
  if (key === 'chair coffee') { const g = apart(a, b); return g < 30 ? (30 - g) * 0.3 : clamp((g - 60) * 0.05, 0, 5); }
  if (key === 'bed night') { const l = toLocal(a, b.x, b.y), s = Math.abs(Math.abs(l[0]) - a.w / 2 - b.w / 2 - 1), y = Math.abs(l[1] + a.d / 2 - b.d / 2); return Math.min(24, (s + y) * 0.22) + (angleDiff(a.r, b.r) > 2 ? 6 : 0); }
  if (key === 'night night') return dist([a.x, a.y], [b.x, b.y]) < 70 ? 14 : 0;
  if (key === 'seat table' || key === 'desk seat') { const t = B === 'table' ? b : a, s = B === 'table' ? a : b, l = toLocal(t, s.x, s.y); return Math.min(20, Math.hypot(Math.max(0, Math.abs(l[0]) - t.w / 2 - 25), Math.max(0, Math.abs(l[1]) - t.d / 2 - 25)) * 0.2); }
  if (key === 'seat seat') return overlap(a, b) > 0 ? 20 : 0;
  if (B === 'small' && (A === 'sofa' || A === 'chair' || A === 'bed') || A === 'small' && B === 'sofa') { const s = A === 'small' ? b : a, l = A === 'small' ? a : b, q = toLocal(s, l.x, l.y); return apart(s, l) < 12 && Math.abs(q[0]) > s.w / 2 && q[1] < 0 ? -4 : apart(s, l) < 30 ? 1 : 0; }
  if (FAMILY[key]) return p; const g = apart(a, b); if (A === 'table' || B === 'table' || A === 'coffee' || B === 'coffee') return p + (g < 60 ? (60 - g) * 0.18 : 0); if (g < 0.5 && A !== 'chair' && B !== 'chair') { const t = angleDiff(a.r, b.r); return p + (t > 80 && t < 100 && A !== 'free' && B !== 'free' ? 2 : 0); } if (A === 'small' || B === 'small' || A === 'pouf' || B === 'pouf') return p + loner(g); return p + loner(g) * 6 + ((A === 'chair' || B === 'chair') && g < 25 ? 3 : 0);
}
/* nothing high between the sofa and the television. For it alone, or for everything when it is one of the two */
const HIDES = { chair: 15, table: 16, wall: 20, free: 15, small: 8, desk: 18, bed: 4 };
export function sight(items, it) {
  const R = role(it), s = R === 'sofa' ? it : items.find(i => role(i) === 'sofa' && i.id !== it.id), t = R === 'tv' ? it : items.find(i => role(i) === 'tv' && i.id !== it.id); if (!s || !t || it !== s && it !== t && !HIDES[R]) return 0; const a = toWorld(s, 0, s.d / 2), v = [t.x - a[0], t.y - a[1]], l = Math.hypot(v[0], v[1]); if (l < 60 || toLocal(s, t.x, t.y)[1] < 0) return 0;
  const q = { x: a[0] + v[0] / 2, y: a[1] + v[1] / 2, w: 130, d: l - 20, r: facing([v[0] / l, v[1] / l]) }; let p = 0; for (const o of it === s || it === t ? items : [it]) if (o.id !== s.id && o.id !== t.id && HIDES[role(o)] && parts(o).some(k => overlap(q, k) > 6)) p += HIDES[role(o)]; return p;
}

/* can a body stand here at all: inside, off the doors, off the others */
export function clash(sc, items, it) {
  const P = parts(it); for (const q of P) { if (outside(sc.poly, sc.ws, q, 1e-4) > 0) return true; if (!flat(it)) for (const d of sc.doors) { if (d.leaves.length) { for (const l of d.leaves) if (swingHit(l, q) > 1e-3) return true; } else if (overlap(d.gate || (d.gate = entry(sc.room, d.o, sc.ws)), q) > 1e-4) return true; } }
  if (!flat(it)) for (const o of items) if (o.id !== it.id && !mayShare(o, it) && Math.hypot(o.x - it.x, o.y - it.y) < (o.w + o.d + it.w + it.d) / 2) for (const q of parts(o)) for (const p of P) if (overlap(p, q) > 1e-4) return true; return false;
}
/* cm of missing free floor in front of a piece, and of the others because of it */
export function squeeze(sc, items, it) {
  let m = 0; const need = b => role(b) !== 'bed' ? zones(b) : b.w >= 120 ? strips(b) : [], Z = need(it); for (const z of Z) { let v = role(it) === 'bed' ? 0 : Math.min(z.d, outside(sc.poly, sc.ws, z, 0.5)); for (const o of items) if (o.id !== it.id && !flat(o) && !mayStandBefore(it, o)) for (const q of parts(o)) v = Math.max(v, overlap(z, q)); m += v; }
  for (const o of items) if (o.id !== it.id && !mayStandBefore(o, it)) for (const z of need(o)) for (const q of parts(it)) m += overlap(z, q); return m;
}
/* the free strips beside a bed */
export const strips = (b, u = 60) => [1, -1].map(s => { const y0 = Math.min(b.d / 2 - 20, 50 - b.d / 2), c = toWorld(b, s * (b.w / 2 + u / 2), (y0 + b.d / 2) / 2); return { x: c[0], y: c[1], w: u, d: b.d / 2 - y0, r: b.r }; });
/* what must be free on each side of a bed, as a choice of places: a wide bed along its whole side; into a narrow one one gets anywhere along it, 90 cm are enough */
export const beside = b => b.w >= 120 ? strips(b).map(z => [z]) : [1, -1].map(s => [-1, 0, 1].map(k => { const c = toWorld(b, s * (b.w / 2 + 30), k * (b.d / 2 - 45)); return { x: c[0], y: c[1], w: 60, d: 90, r: b.r }; }));

/* places worth trying for a piece, given what already stands */
export function spots(sc, items, it) {
  const R = role(it), o = [], put = (x, y, r) => o.push({ ...it, x, y, r: turn(r) }), find = r => items.filter(i => role(i) === r && i.id !== it.id), rel = (t, x, y, r) => { const p = toWorld(t, x, y); put(p[0], p[1], t.r + r); };
  const wall = (gap = 0, spin = 0) => { for (const w of sc.ws) {
    const W = spin ? it.d : it.w, D = spin ? it.w : it.d, h = W / 2; if (w.len < W - 1e-6) continue; const T = [h, w.len - h, w.len / 2], r = facing(w.n) + spin; if (R === 'bed') T.push(h + 62, w.len - h - 62, h + 76, w.len - h - 76, h + 41, w.len - h - 41);
    for (const q of sc.room.openings) if (q.wall === w.i) T.push(q.at + q.w / 2, q.at - h - 3, q.at + q.w + h + 3); const near = [];
    for (const b of items) if (b.id !== it.id && !flat(b)) { const d = (b.x - w.a[0]) * w.n[0] + (b.y - w.a[1]) * w.n[1], s = (b.x - w.a[0]) * w.t[0] + (b.y - w.a[1]) * w.t[1], e = reach(b, w.t); if (d - reach(b, w.n) < D + gap + (spin ? 0 : useOf(it) + 1)) { T.push(s - e - h, s + e + h); if (R === 'bed') T.push(s - e - h - 62, s + e + h + 62, s - e - h - 76, s + e + h + 76); near.push([s - e, s + e]); } if (R === 'tv' && (role(b) === 'sofa' || role(b) === 'bed') || R === 'sofa' && role(b) === 'tv') T.push(s); }
    near.sort((a, b) => a[0] - b[0]); let p = 0; for (const [a, b] of near.concat([[w.len, w.len]])) { if (a - p >= W && a - p < w.len - 1) T.push((a + p) / 2); p = Math.max(p, b); }
    const seen = []; for (const t of T) { if (t < h - 1e-6 || t > w.len - h + 1e-6 || seen.some(v => Math.abs(v - t) < 1)) continue; seen.push(t); const c = onWall(w, t, D / 2 + gap); put(c[0], c[1], r); }
  } };
  const sofa = find('sofa')[0], bed = find('bed')[0], table = find('table')[0], coffee = find('coffee')[0], desk = find('desk')[0];
  if (R === 'coffee' && sofa) { const c = sofa.kind === 'corner', x = c ? (sofa.flip ? 1 : -1) * Math.min(95, sofa.w * 0.42) / 2 : 0, y = c ? -sofa.d / 2 + Math.min(95, sofa.d * 0.6) : sofa.d / 2; for (const g of [42, 36, 50]) for (const s of [0, -30, 30]) rel(sofa, x + s, y + g + it.d / 2, 0); rel(sofa, x, y + 42 + it.w / 2, 90); }
  else if (R === 'chair' && sofa) { const y = sofa.d / 2 + 42 + (coffee ? coffee.d / 2 : 25), cw = coffee ? coffee.w / 2 : 45; for (const s of [1, -1]) { for (const g of [40, 60, 85]) for (const e of [0, -25, 30]) rel(sofa, s * (cw + g + it.d / 2), y + e, s * 90); for (const g of [30, 60]) rel(sofa, s * (it.w / 2 + 6), sofa.d / 2 + 42 + (coffee ? coffee.d : 40) + g + it.d / 2, 180); rel(sofa, s * (sofa.w / 2 + it.w / 2 + 30), 0, 0); } rel(sofa, 0, sofa.d / 2 + 82 + (coffee ? coffee.d : 40) + it.d / 2, 180); wall(1); }
  else if (R === 'night' && bed) { for (const b of find('bed')) for (const s of [1, -1]) rel(b, s * (b.w / 2 + it.w / 2 + 1), -b.d / 2 + it.d / 2, 0); }
  else if (R === 'seat' && (table || desk)) { for (const t of find('table')) for (const c of chairs({ ...t, seats: Math.max(4, t.seats || 0) })) rel(t, c.x, c.y, c.r); for (const t of find('desk')) rel(t, 0, t.d / 2 + 12, 180); }
  else if (R === 'small') { const n = sc.ws.length; sc.ws.forEach((w, i) => { const v = sc.ws[(i + n - 1) % n]; if (w.t[0] * v.n[0] + w.t[1] * v.n[1] > 0.3) { const e = it.w / 2 + 3, c = [w.a[0] + w.n[0] * e + v.n[0] * e, w.a[1] + w.n[1] * e + v.n[1] * e]; put(c[0], c[1], facing(w.n)); } }); for (const s of [1, -1]) { for (const b of [sofa, bed, ...find('chair')]) if (b) rel(b, s * (b.w / 2 + it.w / 2 + 3), -b.d / 2 + it.d / 2 + 2, 0); } wall(3); }
  else if (R === 'pouf' && (sofa || find('chair')[0])) { const t = sofa || find('chair')[0], y = t.d / 2 + 42; for (const s of [1, -1]) { rel(t, s * ((coffee ? coffee.w / 2 : 20) + it.w / 2 + 12), y + it.d / 2, 0); rel(t, s * (t.w / 2 - it.w / 2), y + (coffee ? coffee.d + 25 : 0) + it.d / 2, 0); } wall(2); }
  else if (R === 'table' || R === 'free' || R === 'coffee') { const [a, b, c, d] = sc.B, nx = Math.min(14, Math.max(2, Math.round((c - a) / 38))), ny = Math.min(14, Math.max(2, Math.round((d - b) / 38))); for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) { const x = a + (c - a) * i / nx, y = b + (d - b) * j / ny; if (inside(sc.poly, x, y)) { put(x, y, 0); if (Math.abs(it.w - it.d) > 1) put(x, y, 90); } } if (R !== 'coffee') { wall(); wall(0, 90); } if (R === 'table') { wall(62); wall(77); } }
  else { wall(); if (R === 'sofa') wall(85); }
  return o;
}
/* a rug follows the group it belongs to */
export function layRug(sc, items, rug, used = new Set()) {
  if (rug.lock) return rug; const t = items.filter(i => !used.has(i.id) && ['sofa', 'bed', 'table'].includes(role(i))).sort((a, b) => (role(a) === 'table') - (role(b) === 'table'))[0]; if (!t) return rug; used.add(t.id); const c = items.find(i => role(i) === 'coffee'), p = role(t) === 'sofa' ? (c ? [c.x, c.y] : toWorld(t, 0, t.d / 2 + rug.d / 2 - 25)) : role(t) === 'bed' ? toWorld(t, 0, t.d / 2 - rug.d / 2 + 45) : [t.x, t.y]; for (const r of [t.r, turn(t.r + 90)]) { const q = { ...rug, x: p[0], y: p[1], r }; if (pushIn(sc.room, q, sc.ws) && !clash(sc, [], q)) return q; } return rug;
}

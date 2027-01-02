import { headroom, doorCheck, rectIn } from './clearance.js';
/* The two big answers: does this piece fit and where (fitNow), and what is wrong with the room as it stands (checkNow).
   "Fits" is decided exactly, not on a grid: if a piece can stand anywhere with a given turn, it can also stand in some corner,
   touching two things. So all such corners are tried, and each is tested against walls, door leaves and the other pieces. */
import { facing, cs, front, toWorld, toLocal, onWall, corners, overlap, outside, reach, inside, angleDiff, dist, mid, clamp, square, turn, RAD, EPS } from './geom.js';
import { KINDS, role, flat, parts, zones, sides, useOf, leastOf, mayShare, mayStandBefore } from './catalog.js';
import { ahead, edges, blocked, pushIn } from './fit.js';
import { scene, Walk, CAP } from './walk.js';
import { single, pair, spots, strips, beside, clash, squeeze } from './taste.js';
export const RED = 60, FINE = 75;

/* ---------- where can a piece stand ---------- */
/* a convex solid as corners p and side directions v */
const solid = q => { const [c, s] = cs(q.r); return { p: corners(q), v: [[c, s], [-c, -s], [-s, c], [s, -c]] }; };
const segment = w => ({ p: [w.a, w.b], v: [w.n, [-w.n[0], -w.n[1]]] });
/* the quarter circle of a door leaf as a polygon drawn around it, at most 2 mm too large */
const leafShape = l => { const p = [l.p], v = [[-l.u[0], -l.u[1]], [-l.n[0], -l.n[1]]], N = 12, st = 90 / N, D = a => [l.u[0] * Math.cos(a * RAD) + l.n[0] * Math.sin(a * RAD), l.u[1] * Math.cos(a * RAD) + l.n[1] * Math.sin(a * RAD)], add = (a, R) => { const d = D(a); p.push([l.p[0] + d[0] * R, l.p[1] + d[1] * R]); }; add(0, l.R); for (let i = 0; i <= N; i++) { v.push(D(i * st)); if (i < N) add((i + 0.5) * st, l.R / Math.cos(st / 2 * RAD)); } add(90, l.R); return { p, v }; };
/* a solid seen by the middle of the piece: the piece (rectangle q around its middle) touches it exactly on the edge of this shape. [vx, vy, c, ...] */
function grow(K, q) {
  const [c, s] = cs(q.r), o = []; for (const v of K.v.concat([[c, s], [-c, -s], [-s, c], [s, -c]])) { let dup = false; for (let i = 0; i < o.length; i += 3) if (o[i] * v[0] + o[i + 1] * v[1] > 1 - 1e-11) { dup = true; break; } if (dup) continue; let h = -1e9; for (const p of K.p) { const z = p[0] * v[0] + p[1] * v[1]; if (z > h) h = z; } o.push(v[0], v[1], h + reach(q, v) - q.x * v[0] - q.y * v[1]); } return o;
}
/* everything that limits a piece at one turn. free = with the floor it needs in front (and that others need), else only the bodies */
export class Stand {
  constructor(sc, items, it, r, extra) {
    const o = { ...it, x: 0, y: 0, r }, P = parts(o), Z = extra ? extra(o) : []; this.tooTall = headroom(sc.room, it).state === 'no'; this.sc = sc; this.r = r; this.C = []; this.at = P.concat(Z); /* the middles that must lie in the room */ const add = (K, q) => this.C.push(grow(K, q)), others = items.filter(b => b.id !== it.id && !flat(b));
    for (const q of P) { for (const w of sc.ws) add(segment(w), q); if (flat(it)) continue; for (const d of sc.doors) if (d.leaves.length) for (const l of d.leaves) add(leafShape(l), q); else { const c = onWall(d.w, d.o.at + d.o.w / 2, 30); add(solid({ x: c[0], y: c[1], w: d.o.w, d: 60, r: facing(d.w.n) }), q); }
      for (const b of others) { if (!mayShare(it, b)) for (const k of parts(b)) add(solid(k), q); if (extra) if (!mayStandBefore(b, it)) for (const z of zones(b)) add(solid(z), q); } }
    for (const z of Z) { for (const w of sc.ws) add(segment(w), z); for (const b of others) if (!mayStandBefore(it, b)) for (const k of parts(b)) add(solid(k), z); }
  }
  ok(x, y) {
    if (this.tooTall) return false;
    const C = this.C; for (let n = 0; n < C.length; n++) { const c = C[n]; let out = false; for (let i = 0; i < c.length; i += 3) if (c[i] * x + c[i + 1] * y > c[i + 2] - 1e-5) { out = true; break; } if (!out) { if (n > 3) { C.splice(n, 1); C.unshift(c); } return false; } } return this.at.every(q => inside(this.sc.poly, x + q.x, y + q.y)); // what says no most often is asked first
  }
  /* all corner places; with first = true only one */
  corners(first) {
    const L = [], o = [], B = this.sc.B, key = new Set(); for (const c of this.C) for (let i = 0; i < c.length; i += 3) { let [x, y, z] = [c[i], c[i + 1], c[i + 2]]; if (y < -1e-9 || Math.abs(y) < 1e-9 && x < 0) { x = -x; y = -y; z = -z; } const k = Math.round(x * 1e5) + '_' + Math.round(y * 1e5) + '_' + Math.round(z * 1e3); if (key.has(k)) continue; key.add(k); L.push([x, y, z]); }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], D = a[0] * b[1] - a[1] * b[0]; if (Math.abs(D) < 1e-6) continue; const x = (a[2] * b[1] - b[2] * a[1]) / D, y = (a[0] * b[2] - b[0] * a[2]) / D; if (x < B[0] || x > B[2] || y < B[1] || y > B[3] || !this.ok(x, y)) continue; o.push([x, y]); if (first) return o; } return o;
  }
  /* mark on the map every point where the middle can stand */
  paint(M, bit) {
    const { g, x0, y0, cols, rows, cells } = M, row = new Uint8Array(cols), poly = this.sc.poly; for (let j = 0; j < rows; j++) {
      const y = y0 + (j + 0.5) * g, col = v => clamp(Math.ceil((v - x0) / g - 0.5), 0, cols); row.fill(1); for (const q of this.at) { const X = []; for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const a = poly[i], b = poly[k], t = y + q.y; if ((a[1] > t) !== (b[1] > t)) X.push((b[0] - a[0]) * (t - a[1]) / (b[1] - a[1]) + a[0] - q.x); } X.sort((a, b) => a - b); let p = 0; for (let i = 0; i + 1 < X.length; i += 2) { row.fill(0, p, Math.max(p, col(X[i]))); p = Math.max(p, col(X[i + 1])); } row.fill(0, p); }
      for (const c of this.C) { let l = -1e9, r = 1e9; for (let i = 0; i < c.length && l < r; i += 3) { const z = c[i + 2] - c[i + 1] * y, v = c[i]; if (Math.abs(v) < 1e-12) { if (z <= 1e-6) l = 1e9; } else if (v > 0) r = Math.min(r, z / v); else l = Math.max(l, z / v); } if (r - l > 1e-6) row.fill(0, clamp(Math.floor((l - x0) / g - 0.5 + 1e-6) + 1, 0, cols), clamp(Math.ceil((r - x0) / g - 0.5 - 1e-6), 0, cols)); }
      for (let i = 0, k = j * cols; i < cols; i++) if (row[i]) cells[k + i] |= bit;
    }
  }
}
/* free floor a piece needs: usually one way, a single bed is happy with either side */
function wants(it) { if (role(it) !== 'bed') return [o => zones(o)]; return it.w >= 120 ? [o => strips(o)] : [o => [strips(o)[0]], o => [strips(o)[1]]]; }
function turns(sc, it, half) { const R = [0, 90, 180, 270]; for (const w of sc.ws) { const f = facing(w.n); if (f % 90) for (const k of [0, 90, 180, 270]) { const r = turn(f + k); if (!R.some(q => angleDiff(q, r) < 0.01)) R.push(r); } } return half && it.kind !== 'corner' ? R.filter((r, i) => !R.slice(0, i).some(q => Math.abs(angleDiff(q, r) - 180) < 0.01)) : R; }
const possible = (sc, items, it, free) => turns(sc, it, !free).some(r => (free ? wants(it) : [null]).some(f => new Stand(sc, items, it, r, f).corners(true).length));

/* ---------- does it fit ---------- */
export function fitNow(room, item) {
  const items = room.items.filter(i => i.id !== item.id), base = { ...room, items }, sc = scene(base), B = sc.B, it = { ...item, r: turn(item.r || 0) }; if (it.kind === 'round') it.d = it.w;
  const g = Math.max(2, Math.ceil(Math.sqrt((B[2] - B[0]) * (B[3] - B[1]) / 40000) * 2) / 2), map = { g, x0: B[0], y0: B[1], cols: Math.ceil((B[2] - B[0]) / g), rows: Math.ceil((B[3] - B[1]) / g), cells: null }; map.cells = new Uint8Array(map.cols * map.rows);
  const height = headroom(room, it);
  const out = { state: 'no', place: null, lack: null, pass: 0, passAt: null, passSeg: null, map, places: [], largest: { w: 0, state: 'no' }, door: throughDoor(room, it) };
  out.height = height;
  if (height.state === 'no') { out.lack = { side: 'h', cm: -height.gap }; return out; }
  let free = true, L = places(sc, items, it, true, map);
  if (!L.length) { free = false; L = places(sc, items, it, false, map); }
  // Narrow angle intervals can be much smaller than a one-degree grid. Check
  // the exact empty-bounds angle and the user's rotation against every solid.
  if (!L.length) {
    const a = rectIn(it.w, it.d, B[2]-B[0], B[3]-B[1]) * 180 / Math.PI;
    const angles = new Set([it.r, ...(a >= 0 ? [a, 180-a, 180+a, 360-a] : [])]);
    if (items.length < 16) for (let r = 5; r < 180; r += 5) angles.add(r);
    for (const r of angles) {
      if (r % 90 === 0) continue;
      const stand = new Stand(sc, items, it, r);
      for (const [x,y] of stand.corners(true)) {
        const p = { ...it, x, y, r, n: 5 };
        if (!blocked(base,p).length) L.push(p);
      }
      if (L.length >= 4) break;
    }
  }
  if (L.length) {
    /* the coarse grid sorts the places, the fine one measures those that are shown */ const Q = new Walk(sc, 10), W = new Walk(sc), old = w => new Map(w.run(items).stops.map(s => [s.to, s.cm])), was = old(Q), fineWas = old(W), order = rate(sc, items, it, L, Q, was, free), best = [], far = p => best.every(q => dist([p.x, p.y], [q.x, q.y]) >= 45 || angleDiff(p.r, q.r) >= 45 && dist([p.x, p.y], [q.x, q.y]) >= 12); for (const p of order) { if (best.length > 5) break; if (best.length && (p.pass < FINE && best[0].pass >= FINE || p.pass < RED && best[0].pass >= RED || !far(p))) continue; best.push(measure(items, it, p, W, fineWas)); }
    best.sort((a, b) => (b.pass >= FINE) - (a.pass >= FINE) || a.v - b.v); const b = best[0], pl = p => ({ x: p.x, y: p.y, r: p.r }), fine = free && b.pass >= FINE && height.state !== 'tight' /* a ceiling nobody measured is its own question (sure.js), not a doubt about the floor */; out.state = fine ? 'fits' : 'tight'; out.place = pl(b); out.pass = Math.round(b.show); out.passAt = b.at; out.passSeg = b.seg;
    for (const p of best) if (!(p.pass < FINE && fine || p.pass < RED && b.pass >= RED)) out.places.push(pl(p));
    out.largest = largest(sc, items, it, out.state, Q, was);
  } else { const w = shrink(sc, items, it, 'w'), d = it.kind === 'round' ? 0 : shrink(sc, items, it, 'd'), a = it.w - w, b = it.d - d, less = (side, v) => { let cm = Math.max(1, Math.ceil(v - 0.06)); if (!possible(sc, items, { ...it, [side]: it[side] - cm, ...(it.kind === 'round' ? { d: it.w - cm } : {}) }, false)) cm++; return { cm, side }; }; out.lack = w <= 0 && d <= 0 ? null : d <= 0 || w > 0 && a <= b ? less('w', a) : less('d', b); out.largest = { w: Math.floor(w), state: w > 0 ? 'tight' : 'no' }; }
  return out;
}
/* every place worth looking at: first the ones a person would choose, then all corners of the free floor */
function places(sc, items, it, free, map) {
  const o = [], S = spots(sc, items, it); for (const r of turns(sc, it)) for (const f of free ? wants(it) : [null]) { const s = new Stand(sc, items, it, r, f); if (map && r % 90 === 0) s.paint(map, 1 << r / 90); for (const p of S) if (angleDiff(p.r, r) < 0.01 && s.ok(p.x, p.y)) o.push({ ...it, x: p.x, y: p.y, r, n: 0 }); for (const p of s.corners()) o.push({ ...it, x: p[0], y: p[1], r, n: 5 }); } return o;
}
/* put the best first: by taste, then the best two dozen by how well one can still walk. Places with a good way come before all others.
   pass = the narrowest way that has to do with this piece: the way to it, and every way it made narrower */
function rate(sc, items, it, L, W, was, free, n = 26, one = false) { // one = stop at the first good place
  const back = KINDS[it.kind].back; for (const p of L) { p.v = p.n + single(sc, p); for (const o of items) p.v += pair(p, o); if (!back && p.r >= 180 && it.kind !== 'armchair') p.v += 0.1; } L.sort((a, b) => a.v - b.v || a.x - b.x || a.y - b.y); const P = []; let good = 0;
  for (const p of L) { if (P.length >= n) break; if (P.some(q => q.r === p.r && Math.abs(q.x - p.x) < 9 && Math.abs(q.y - p.y) < 9)) continue; P.push(p); }
  for (const p of P) { measure(items, it, p, W, was); p.v += toll(p.pass); if (p.pass >= FINE) { good++; if (one) return [p]; } }
  if (free && !good && L.length > P.length && n < 90) return rate(sc, items, it, L, W, was, free, 90); return P.sort((a, b) => (b.pass >= FINE) - (a.pass >= FINE) || a.v - b.v);
}
function measure(items, it, p, W, was) { const m = W.run(items.concat([p])); let w = null; for (const s of m.stops) if ((s.to === it.id || s.cm < was.get(s.to) - 0.5) && (!w || s.cm < w.cm)) w = s; p.pass = w ? w.cm : CAP; w = w || m.worst || m; p.show = w.cm; p.at = w.at; p.seg = w.seg; return p; }
/* points for a narrow way */
export const toll = cm => cm >= 95 ? 0 : cm >= FINE ? (95 - cm) * 0.15 : cm >= RED ? 3 + (FINE - cm) * 0.9 : 26 + (RED - cm) * 1.2;
/* the largest size of one side that still stands somewhere; 0 when none does */
function shrink(sc, items, it, side, free = false) { let lo = 0, hi = it[side]; const at = v => possible(sc, items, { ...it, [side]: v, ...(it.kind === 'round' ? { d: v } : {}) }, free); if (!at(5)) return 0; lo = 5; while (hi - lo > 0.05) { const m = (lo + hi) / 2; if (at(m)) lo = m; else hi = m; } return Math.floor(lo * 10 + 0.5) / 10; }
/* the widest piece of the same depth that gets the same word, whole cm. The last step is checked with the full answer, not only the size. */
function largest(sc, items, it, state, W, was) {
  const B = sc.B, free = state === 'fits', size = v => ({ ...it, w: v, ...(it.kind === 'round' ? { d: v } : {}) }), full = v => { const q = size(v), L = places(sc, items, q, true); return L.length > 0 && rate(sc, items, q, L, W, was, false, 12, true)[0].pass >= FINE; };
  let lo = Math.floor(it.w), hi = Math.min(1200, Math.ceil(Math.hypot(B[2] - B[0], B[3] - B[1])) + 1); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (possible(sc, items, size(m), free)) lo = m; else hi = m; } if (!free || lo <= it.w || full(lo)) return { w: lo, state };
  hi = lo; lo = Math.floor(it.w); while (hi - lo > 2) { const m = (lo + hi) >> 1; if (full(m)) lo = m; else hi = m; } return { w: lo, state };
}
/* A single clear opening for the assembled item. No inference about cartons
   or about getting from one opening to the next. */
export function throughDoor(room, it) {
  const rank = { fits: 0, tight: 1, no: 2 };
  const doors = room.openings.filter(o => ['door','opening'].includes(o.kind))
    .map(o => ({...doorCheck(o, [it.w, it.d, it.h]), id: o.id}));
  return doors.sort((a,b) => rank[a.state]-rank[b.state] || b.have-a.have)[0]
    || { ok: false, state: 'none', have: null };
}

/* ---------- what is wrong ---------- */
const ORDER = { ceiling: -1, headroom: 7, outside: 0, overlap: 1, door: 2, pass: 3, front: 4, bed: 5, window: 6 };
/* all warnings of a layout and the walk through it, without proposals */
export function judge(sc, items, W) {
  const room = { ...sc.room, items }, out = [], add = (kind, red, cm, a, b, at, o) => out.push({ id: [kind, a, b].join(':'), kind, red, cm: Math.round(cm), a, b, at: at.map(v => Math.round(v * 10) / 10), fix: null, ...o }), tight = new Set(), hit = new Set();
  for (const it of items) for (const h of blocked(room, it)) { const c = [it.x, it.y]; if (h.with === 'ceiling') { add('ceiling', true, Math.ceil(h.cm), it.id, 'ceiling', c); } else if (h.with === 'wall') { const p = corners(it).sort((a, b) => far(sc, b) - far(sc, a))[0]; add('outside', true, Math.max(1, h.cm), it.id, 'wall', p); } else if (h.with === 'door') { const o = room.openings.find(q => q.id === h.door); add('door', true, Math.max(1, h.cm), h.door, it.id, mid(c, onWall(sc.ws[o.wall], o.at + o.w / 2, 20))); tight.add(h.door); } else { const k = [it.id, h.with].sort().join(':'); hit.add(it.id); if (tight.has(k)) continue; tight.add(k); const b = items.find(q => q.id === h.with); add('overlap', true, Math.max(1, h.cm), it.id, h.with, mid(c, [b.x, b.y])); } }
  const m = W.run(items); for (const it of items) {
    const height = headroom(room,it);
    if (height.state === 'tight') add('headroom', false, height.gap, it.id, 'ceiling', [it.x,it.y], {need:height.buffer});
    if (flat(it)) continue; const u = useOf(it), R = role(it); if (R === 'bed') { const S = beside(it), E = edges(room, b => b.id === it.id || role(b) === 'night' || mayStandBefore(it, b), sc.ws), f = S.map((Z, i) => Z.map(z => ahead({ x: z.x, y: z.y, r: it.r + (i ? 90 : 270) }, -30, z.d / 2, E) || { cm: 999, to: 'wall', a: [it.x, it.y], b: [it.x, it.y] }).reduce((a, b) => b.cm > a.cm ? b : a)), [lo, hi] = f[0].cm <= f[1].cm ? f : [f[1], f[0]]; if (hi.cm < RED - 0.5) { add('bed', true, hi.cm, it.id, hi.to, mid(hi.a, hi.b), { seg: [hi.a, hi.b], need: FINE }); tight.add(it.id); } else if (it.w >= 120 && lo.cm < RED - 0.5) add('bed', false, lo.cm, it.id, lo.to, mid(lo.a, lo.b), { seg: [lo.a, lo.b], need: RED }); continue; }
    const Z = zones(it); if (!Z.length) continue; const skip = b => b.id === it.id || mayStandBefore(it, b), E = edges(room, skip, sc.ws); let w = null, used = 0; for (const z of Z) { const n = z.need || u, [lx, ly] = toLocal(it, z.x, z.y), turned = R === 'table' && Math.abs(lx) > 1 || it.kind === 'crib', r = z.f !== undefined ? z.f : turned ? it.r + (lx > 0 ? 270 : 90) : it.r + (ly < 0 ? 180 : 0), q = ahead({ x: z.x, y: z.y, r }, -n / 2, z.half || (turned ? z.d : z.w) / 2, E); if (!q) continue; if (q.cm >= n - 0.5) used++; q.need = n; q.z = z; q.lack = n - q.cm + (z.hard && q.cm < n - 0.5 ? 1e3 : 0); if (!w || q.lack > w.lack) w = q; }
    if (w && w.cm < w.need - 0.5) { const red = !!w.z.hard || w.cm < (w.need === u ? leastOf(it) : w.need < 50 ? 0 : w.need * 0.8) - 0.5 && !(R === 'table' && (w.cm < 5 || w.cm >= 45) && used) && R !== 'tv'; add('front', red, w.cm, it.id, w.to, mid(w.a, w.b), { seg: [w.a, w.b], need: w.need, ...(w.z.hard ? { open: true } : w.z.side ? { side: true } : {}) }); tight.add(it.id); }
  }
  const seen = new Set(); for (const s of m.stops.slice().sort((a, b) => a.cm - b.cm)) { if (s.cm >= FINE - 0.5) continue; const k = s.by && s.seg ? s.seg.map(p => p.map(v => Math.round(v / 8))).join() : s.to; if (seen.has(k)) continue; seen.add(k); if (s.near && tight.has(s.to) || hit.has(s.to) && s.cm < 1) continue; add('pass', s.cm < RED - 0.5, s.cm, s.by ? s.by[0] : s.near || !sc.main ? s.to : sc.main.o.id, s.by ? s.by[1] : 'wall', s.at, { to: s.to, seg: s.seg, need: FINE }); }
  for (const it of items) if (KINDS[it.kind].tall || it.h > 150 && role(it) !== 'small') for (const G of sc.glass) if (it.h > (G.o.kind === 'balcony' ? 0 : G.o.sill) + 20) { const c = onWall(G.w, G.o.at + G.o.w / 2, 20), z = { x: c[0], y: c[1], w: G.o.w, d: 40, r: facing(G.w.n) }; let v = 0; for (const q of parts(it)) if (overlap(z, q) > 3) { const l = toLocal(z, q.x, q.y)[0], e = reach(q, G.w.t); v = Math.max(v, Math.min(G.o.w / 2, l + e) - Math.max(-G.o.w / 2, l - e)); } if (v > 5) add('window', false, v, it.id, G.o.id, c); }
  out.sort((a, b) => b.red - a.red || ORDER[a.kind] - ORDER[b.kind] || (ORDER[a.kind] < 3 ? b.cm - a.cm : a.cm - b.cm)); return { warnings: out, m };
}
const far = (sc, p) => { let m = 1e9; for (const w of sc.ws) m = Math.min(m, (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]); return -m; };
const weight = w => w.reduce((s, q) => s + (q.red ? 100 : 10), 0);

export function checkNow(room) {
  const sc = scene(room), J = judge(sc, room.items, new Walk(sc)), Q = new Walk(sc, 10), R = v => Math.round(v), q = Q.run(room.items), stops = J.m.stops.map((s, i) => ({ to: s.to, cm: R(s.cm), at: s.at.map(R), path: Q.way(q.stops[i]) })), t = J.m.worst;
  J.warnings.slice(0, 3).forEach(w => { if (w.b === 'ceiling') return; const items = repair(sc, room.items, J.warnings, w, Q); if (items) w.fix = { ...room, items }; });
  return { warnings: J.warnings, walk: { cm: R(J.m.cm), at: J.m.at.map(R), seg: J.m.seg, path: t ? stops[J.m.stops.indexOf(t)].path : [], stops } };
}
/* one small move that takes a warning away and brings no new red one */
function repair(sc, items, all, w, Q) {
  const L = [], was = weight(all); for (const [n, id] of [w.a, w.b, w.to].entries()) {
    const it = items.find(i => i.id === id); if (!it || it.lock || flat(it) || L.some(p => p.id === id)) continue; const others = items.filter(i => i !== it), add = (x, y, r = it.r) => { const p = { ...it, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, r }, d = Math.hypot(x - it.x, y - it.y); if (d < 0.5 && r === it.r || clash(sc, others, p)) return; p.v = d * 0.1 + (angleDiff(r, it.r) > 1 ? 8 : 0) + single(sc, p) + squeeze(sc, others, p) * 0.3; for (const o of others) p.v += pair(p, o); L.push(p); };
    if (w.seg && n < 2) { const [a, b] = n ? [w.seg[1], w.seg[0]] : w.seg, l = dist(a, b) || 1, u = l > 1 ? [(a[0] - b[0]) / l, (a[1] - b[1]) / l] : front(it.r + 180), room = ahead({ x: it.x, y: it.y, r: facing(u) }, reach(it, u), reach(it, [u[1], -u[0]]), edges({ ...sc.room, items }, o => o.id === it.id, sc.ws)); for (const need of [FINE, RED + 1, w.need || FINE]) if (need > w.cm) add(it.x + u[0] * (need - l), it.y + u[1] * (need - l)); if (room) add(it.x + u[0] * room.cm, it.y + u[1] * room.cm); }
    if (w.kind === 'overlap' || w.kind === 'door') for (const v of [0, 90, 180, 270]) { const u = front(it.r + v); for (const d of w.kind === 'door' ? [w.cm, 30, 60, 90] : [w.cm]) add(it.x + u[0] * d, it.y + u[1] * d); } if (w.kind === 'outside') { const p = { ...it }; pushIn(sc.room, p, sc.ws); add(p.x, p.y); }
    for (const p of spots(sc, others, it)) add(p.x, p.y, p.r);
  }
  L.sort((a, b) => a.v - b.v); let left = 7; const tried = []; for (const p of L) { if (!left) break; if (tried.some(q => q.id === p.id && q.r === p.r && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 12)) continue; tried.push(p); left--; const N = items.map(i => i.id === p.id ? p : i), q = judge(sc, N, Q).warnings; if (weight(q) < was && !q.some(v => v.id === w.id && v.cm < w.cm + 8 || v.red && !all.some(o => o.id === v.id))) { delete p.v; return N; } } return null;
}

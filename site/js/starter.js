/* Ready rooms: a kind of room and its size in, up to three clearly different furnished versions out.
   Every number that is shown comes from the engine that also checks the person's own room (core.js, walk.js, fit.js):
   nothing overlaps, no door is blocked, no high thing hides a window, and the way is as wide as it says. A version with a red warning is thrown away.
   The same file is the worker: ready() asks it, and if a browser refuses workers the page works in small bites. */
import { onWall, bounds, area, inside, facing, overlap, toLocal, toWorld, reach, angleDiff, dist, swingHit, corners } from './geom.js';
import { KINDS, OPEN, make, newId, role, flat, parts, seatsOf, mayShare } from './catalog.js';
import { rectRoom } from './fit.js';
import { scene, Walk } from './walk.js';
import { single, pair, spots, clash, squeeze, sight, layRug, stance, apart } from './taste.js';
import { judge, toll, fitNow, FINE, RED } from './core.js';
import { facts } from './layouts.js';

/* ---------- what belongs in which room ----------
   A want is "kind width depth [seats]", from the size one would like down to the smallest; the first kind that exists in catalog.js is taken,
   so new kinds can be named here before they exist. must = without it this is no such room. may = added one by one while it stays comfortable. */
const SOFA = 'sofa 205 92|sofa 185 88|sofa 160 85|sofa 135 80', TV = 'tv 160 40|tv 130 40|tv 110 36|tv 80 34', LOW = 'coffee 100 55|coffee 80 50|coffee 60 45', RUG = 'rug 240 170|rug 200 140|rug 160 110', GREEN = 'plant 45 45|plant 32 32', NIGHT = 'night 45 40|night 36 36|night 28 30';
export const TYPE = {
  living: { size: [460, 380], usual: [[380, 320], [460, 380], [580, 420]], key: 'sofa 135 80', plans: {
    space: { must: [SOFA, TV], may: [LOW, RUG, GREEN, 'lamp 38 38'], show: ['pass', 'free', 'tv'] },
    seats: { must: ['corner 270 175|sofa 240 95|sofa 205 92|sofa 160 85', 'armchair 82 82|armchair 72 74', TV], may: [LOW, 'armchair 82 82|armchair 72 74', RUG, 'pouf 48 48', 'lamp 38 38', GREEN], show: ['seats', 'pass', 'tv'] },
    eat: { must: [SOFA, 'dining 140 85 4|dining 120 80 4|round 90 90 4|dining 80 75 2', TV], may: [LOW, RUG, 'sideboard 140 42|console 100 32', GREEN], show: ['table', 'pass', 'tv'] },
    read: { must: [SOFA, 'bookcase 120 32|bookcase 80 30', 'armchair 80 82|armchair 70 74'], may: ['lamp 38 38', LOW, RUG, 'bookcase 80 30', GREEN], show: ['books', 'seats', 'pass'] } }, bits: ['armchair 82 82|armchair 62 66', 'tv 100 36|tv 70 30', 'bookcase 60 28|bookcase 40 24', GREEN] },
  bedroom: { size: [400, 350], usual: [[320, 300], [400, 350], [480, 400]], key: 'single 90 200', plans: {
    space: { must: ['bed 170 210|bed 150 210|bed 130 205|single 100 210|single 90 200', 'wardrobe 150 60|wardrobe 120 60|wardrobe 100 60|wardrobe 80 58'], may: [NIGHT, NIGHT, 'rug 200 140|rug 160 110', GREEN], show: ['pass', 'bedw', 'store'] },
    store: { must: ['bed 170 210|bed 150 210|bed 130 205|single 90 200', 'wardrobe 280 60|wardrobe 240 60|wardrobe 200 60|wardrobe 160 60'], may: [NIGHT, NIGHT, 'dresser 100 48|dresser 75 45', 'mirror 50 10'], show: ['store', 'bedw', 'pass'] },
    desk: { must: ['bed 170 210|bed 150 210|bed 130 205|single 90 200', 'desk 120 65|desk 100 60|desk 80 55', 'wardrobe 150 60|wardrobe 120 60|wardrobe 100 60|wardrobe 80 58'], may: [NIGHT, NIGHT, 'chair 45 45', GREEN], show: ['desk', 'store', 'pass'] } }, bits: ['single 90 200|single 80 190', 'wardrobe 80 58|wardrobe 55 50', 'night 36 36', 'mirror 45 10'] },
  kids: { size: [360, 300], usual: [[290, 250], [360, 300], [420, 350]], key: 'single 80 180', plans: {
    play: { must: ['kidbed 78 168|single 100 210|single 90 200|single 80 180', 'wardrobe 100 58|wardrobe 80 58'], may: ['bookcase 80 30|bookcase 60 28', 'toybox 80 42|toybox 60 40', 'rug 200 140|rug 160 110|rug 120 90', 'pouf 45 45'], show: ['play', 'pass', 'store'] },
    two: { must: ['bunk 98 208|single 95 205|single 90 200', 'single 95 205|single 90 200|single 80 190', 'wardrobe 120 58|wardrobe 100 58|wardrobe 80 58'], may: ['bookcase 60 28', 'rug 160 110|rug 120 80'], show: ['beds', 'pass', 'store'] },
    desk: { must: ['single 100 210|single 90 200|single 80 190', 'desk 120 60|desk 100 55|desk 80 50', 'wardrobe 100 58|wardrobe 80 58'], may: ['bookcase 80 30|bookcase 60 28', 'chair 42 42', 'rug 160 110|rug 120 80'], show: ['desk', 'play', 'pass'] } }, bits: ['single 80 180|crib 66 124', 'wardrobe 80 58|bookcase 60 28', 'pouf 45 45'] },
  office: { size: [340, 280], usual: [[260, 220], [340, 280], [420, 340]], key: 'desk 80 50', plans: {
    light: { must: ['desk 160 80|desk 140 70|desk 120 65|desk 100 60|desk 80 50'], may: ['bookcase 120 32|bookcase 80 30|bookcase 60 28', 'shelf 60 40', 'armchair 78 78', GREEN, 'rug 160 110'], show: ['desk', 'pass', 'free'] },
    two: { must: ['desk 140 70|desk 120 65|desk 100 60|desk 80 55', 'desk 140 70|desk 120 65|desk 100 60|desk 80 55'], may: ['bookcase 80 30|bookcase 60 28', 'shelf 60 40', GREEN], show: ['desks', 'pass', 'free'] },
    guest: { must: ['sofabed 200 95|sofa 185 88|sofa 160 85|single 90 200', 'desk 120 65|desk 100 60|desk 80 55'], may: ['bookcase 80 30|bookcase 60 28', LOW, 'lamp 38 38', GREEN], show: ['guest', 'desk', 'pass'] } }, bits: ['desk 80 50|desk 60 45', 'shelf 40 35', GREEN] },
  dining: { size: [400, 340], usual: [[300, 260], [400, 340], [480, 380]], key: 'dining 80 70 2', plans: {
    space: { must: ['dining 120 80 4|dining 80 80 4|dining 80 70 2'], may: ['sideboard 120 42|console 90 32', GREEN, 'rug 240 170'], show: ['table', 'pass', 'free'] },
    many: { must: ['dining 220 95 8|dining 180 90 6|dining 160 90 6|dining 140 85 6'], may: ['sideboard 160 45|sideboard 120 42', GREEN, 'lamp 38 38'], show: ['table', 'pass', 'free'] },
    round: { must: ['round 120 120 6|round 110 110 4|round 90 90 4|round 80 80 2', 'sideboard 160 45|sideboard 120 42|sideboard 90 38|console 80 30'], may: ['bookcase 80 32', 'armchair 80 80', GREEN, 'lamp 38 38'], show: ['table', 'chest', 'pass'] } }, bits: ['dining 70 60 2|dining 60 60 2', 'console 60 25'] },
  kitchen: { size: [360, 280], usual: [[280, 200], [360, 280], [440, 360]], key: 'sink 50 60', floor: 'tile', plans: {
    line: { run: 1, must: [], may: ['round 80 80 2|dining 70 60 2', GREEN], show: ['worktop', 'pass', 'free'] },
    sides: { run: 2, must: [], may: [GREEN], show: ['worktop', 'between', 'pass'] },
    eat: { run: 1, must: ['dining 140 80 4|dining 120 75 4|round 90 90 4|dining 80 70 2|round 70 70 2'], may: ['shelf 60 30', GREEN], show: ['table', 'worktop', 'pass'] },
    island: { run: 1, must: ['island 180 90|island 140 80|island 110 70'], may: ['shelf 60 30', GREEN], show: ['worktop', 'pass', 'free'] } }, bits: ['sink 60 60|sink 50 55', 'hob 60 60|hob 45 55', 'fridge 55 58|fridge 48 52'] },
  bath: { size: [260, 210], usual: [[190, 160], [260, 210], [320, 250]], key: 'shower 75 75', floor: 'tile', plans: {
    shower: { must: ['shower 120 80|shower 90 90|shower 90 80|shower 75 75', 'wc 38 66|wc 36 56', 'basin 80 48|basin 60 46|basin 50 40|basin 40 32'], may: ['towelrail 50 10|shelf 40 30', GREEN], show: ['pass', 'free', 'showerw'] },
    tub: { must: ['bath 170 75|bath 160 70|bath 150 70|bath 140 70', 'wc 38 66|wc 36 56', 'basin 80 48|basin 60 46|basin 50 40|basin 40 32'], may: ['shelf 40 30', GREEN], show: ['tubw', 'pass', 'free'] },
    wash: { must: ['shower 90 80|shower 80 80|shower 75 75', 'washer 60 60|washer 60 45', 'wc 38 66|wc 36 56', 'basin 60 46|basin 50 40|basin 40 32'], may: ['shelf 40 30'], show: ['washer', 'pass', 'free'] } }, bits: ['wc 36 56', 'basin 50 40|basin 40 32', 'shower 75 75|shower 70 70'] },
  studio: { size: [620, 460], usual: [[480, 360], [620, 460], [720, 520]], key: 'single 90 200', plans: {
    apart: { run: 1, must: ['bed 150 210|bed 130 205|single 100 210|single 90 200', 'wardrobe 150 60|wardrobe 120 60|wardrobe 80 58', 'sofa 185 88|sofa 160 85|sofa 135 80|armchair 78 78', 'dining 80 75 2|round 70 70 2'], may: [TV, NIGHT, LOW, RUG, GREEN], show: ['store', 'seats', 'pass'] },
    company: { run: 1, must: ['sofabed 210 95|sofa 220 95|sofa 185 88|sofa 160 85', 'single 100 210|single 90 200', 'dining 120 80 4|round 90 90 4|dining 80 75 2', TV], may: ['wardrobe 120 60|wardrobe 80 58', LOW, 'armchair 78 78', RUG, GREEN], show: ['seats', 'table', 'pass'] },
    work: { run: 1, must: ['bed 150 210|bed 130 205|single 100 210|single 90 200', 'desk 140 70|desk 120 65|desk 100 60|desk 80 55', 'wardrobe 150 60|wardrobe 120 60|wardrobe 80 58'], may: ['armchair 80 80', 'round 80 80 2', 'bookcase 80 30', NIGHT, GREEN], show: ['desk', 'store', 'pass'] } }, bits: ['single 90 200|single 80 190', 'wardrobe 80 58', 'dining 70 60 2', 'sink 60 60'] },
  hall: { size: [360, 170], usual: [[240, 130], [360, 170], [450, 210]], key: 'coat 40 25', plans: {
    space: { must: ['coat 100 30|coat 70 28|coat 50 25'], may: ['shoes 80 22|shoes 60 18', 'mirror 50 6|mirror 40 5', 'plant 32 32'], show: ['pass', 'free', 'coats'] },
    store: { must: ['wardrobe 180 60|wardrobe 150 58|wardrobe 120 50|wardrobe 100 42|wardrobe 80 40', 'shoes 80 22|shoes 60 18'], may: ['mirror 50 6|mirror 40 5', 'coat 50 25'], show: ['store', 'pass', 'free'] },
    sit: { must: ['bench 100 36|bench 80 32|bench 70 30', 'coat 90 28|coat 60 26|coat 40 25'], may: ['shoes 80 22|shoes 60 18', 'mirror 50 6|mirror 40 5', 'console 70 25'], show: ['bench', 'coats', 'pass'] } }, bits: ['coat 50 25|coat 35 20', 'shoes 60 18', 'mirror 40 5'] }
};
export const TYPES = Object.keys(TYPE), LIMIT = 3;

/* an empty room of one kind: the door and the window are a guess until the person moves them */
export function blank(type, w, d) {
  const T = TYPE[type] || TYPE.living, W = w || T.size[0], D = d || T.size[1], poly = rectRoom(W, D), door = (o) => ({ id: 'd1', kind: 'door', ...OPEN.door, hinge: 'b', swing: 'in', ...o }), win = (o) => ({ id: 'w1', kind: 'window', ...OPEN.window, hinge: 'a', swing: 'out', ...o }), O = [];
  if (type === 'hall') { O.push(door({ wall: 3, w: 90, at: Math.max(0, (D - 90) / 2) })); if (W > 220) O.push({ id: 'd2', kind: 'opening', ...OPEN.opening, w: 80, wall: 1, at: Math.max(0, (D - 80) / 2), hinge: 'a', swing: 'out' }); }
  else { const dw = type === 'bath' ? 70 : 80, ww = type === 'bath' ? 60 : Math.min(W - 60, W > 520 ? 200 : 140); O.push(door({ wall: 2, w: Math.min(dw, W), at: Math.min(8, Math.max(0, W - dw)) })); if (ww >= 40) O.push(win({ wall: 0, w: ww, at: (W - ww) / 2, ...(type === 'bath' ? { h: 60, sill: 150 } : {}) })); }
  return { v: 2, id: newId('m'), name: '', type: TYPE[type] ? type : 'living', poly, h: 270, guess: { size: true, door: true, window: true }, openings: O, items: [], fixed: [], style: '', floor: T.floor || '' };
}

/* ---------- reading the wants ---------- */
const read = s => s.split('|').map(q => { const [kind, w, d, n] = q.split(' '); return { kind, w: +w, d: +d, n: +n || 0 }; }).filter(q => KINDS[q.kind]), kept = new Map(), sizes = s => { if (!kept.has(s)) { const L = read(s); /* only the first kind that exists counts among names for the same thing */ kept.set(s, L); } return kept.get(s); };
const lim = (v, k) => Math.max(k[0], Math.min(k[1], v)), piece = q => { const K = KINDS[q.kind], it = make(q.kind, { w: lim(q.w, K.w), d: lim(q.d, K.d), guess: true, lock: false }); if (K.role === 'table') it.seats = q.n || 4; return it; };
const ORDER = { bed: 0, sofa: 2, tv: 3, coffee: 4, table: 5, desk: 6, wall: 7, free: 7, chair: 8, night: 9, seat: 10, pouf: 11, small: 12 }, solid = L => L.filter(i => !flat(i)), foot = L => solid(L).reduce((s, i) => s + i.w * i.d, 0);

/* a high thing in front of a window */
const hides = (sc, it) => it.h > 60 && sc.glass.some(G => { if (it.h <= (G.o.kind === 'balcony' ? 0 : G.o.sill) + 20) return false; const c = onWall(G.w, G.o.at + G.o.w / 2, 21), z = { x: c[0], y: c[1], w: G.o.w, d: 42, r: facing(G.w.n) }; return parts(it).some(q => overlap(z, q) > 1); });
const near = (a, b) => angleDiff(a.r, b.r) < 1 && dist([a.x, a.y], [b.x, b.y]) < 45;

/* points a place gets for itself: what taste.js says, and a few things that only matter when a whole room is made from nothing */
function alone(sc, it, was) {
  let v = single(sc, it); if (role(it) === 'bed' && it.w < 120 && sc.room.type === 'studio') { const S = stance(sc, it); if (Math.min(S.l, S.r) > 3) v += 12; } if (it.kind === 'wc') for (const d of sc.doors) if (toLocal(it, d.m[0], d.m[1])[1] > 0 && Math.abs(toLocal(it, d.m[0], d.m[1])[0]) < 60) v += 2;
  if (was) for (const w of was) if (w.kind === it.kind && near(w, it)) v += 5; return v;
}
/* and for its neighbours. Too little free floor in front of anything counts heavily */
function beside(sc, items, it) {
  let v = sight(items, it), g = 1e9; for (const o of items) if (!flat(o)) { v += pair(it, o); if (role(it) === 'pouf' && (role(o) === 'sofa' || role(o) === 'coffee')) g = Math.min(g, apart(it, o)); } return g < 1e9 && g > 45 ? v + 20 : v;
}
const crowd = (sc, items, it) => { const s = squeeze(sc, items, it); return s > 0.6 ? 7 + s * 0.4 : 0; }, worth = (sc, items, it) => alone(sc, it) + beside(sc, items, it) + crowd(sc, items, it);
const hits = (items, it) => { const P = parts(it); for (const o of items) if (o.id !== it.id && !mayShare(o, it) && Math.hypot(o.x - it.x, o.y - it.y) < (o.w + o.d + it.w + it.d) / 2) for (const q of parts(o)) for (const p of P) if (overlap(p, q) > 1e-4) return true; return false; };
/* an island stands before the units with room to walk between */
const places = (sc, items, it) => { if (it.kind !== 'island') return spots(sc, items, it); const o = [], u = items.filter(i => ['sink', 'hob', 'counter'].includes(i.kind)); if (!u.length) return o; const s = u.find(i => i.kind === 'sink') || u[0], X = u.map(i => toLocal(s, i.x, i.y)[0]), m = (Math.min(...X) + Math.max(...X)) / 2; for (const gap of [110, 100, 120, 92]) for (const e of [0, -40, 40, -80, 80]) { const p = toWorld(s, m + e, s.d / 2 + gap + it.d / 2); o.push({ ...it, x: p[0], y: p[1], r: s.r }); } return o; };
/* the big things, many plans side by side */
function* beam(sc, base, todo, width, was) {
  let P = [{ items: base, v: 0 }]; for (const it of todo) {
    /* two things at the same two places are looked at once, however many plans share them */
    const N = [], own = new Map(), met = new Map(), meet = (o, c, e) => { let m = met.get(o); if (!m) met.set(o, m = new Map()); let v = m.get(e); if (v === undefined) m.set(e, v = hits([o], c) ? 1e9 : flat(o) ? 0 : pair(c, o)); return v; }; for (const p of P) { const seen = new Set(); for (const c of places(sc, p.items, it)) {
      const k = Math.round(c.x / 4) + ',' + Math.round(c.y / 4) + ',' + Math.round(c.r); if (seen.has(k)) continue; seen.add(k); const e = Math.round(c.x * 10) + ',' + Math.round(c.y * 10) + ',' + c.r; let b = own.get(e); if (b === undefined) { b = clash(sc, [], c) || hides(sc, c) ? 1e9 : alone(sc, c, was); own.set(e, b); }
      let v = p.v + b; if (v > 90) continue; for (const o of p.items) if ((v += meet(o, c, e)) > 1e8) break; if (v > 1e8) continue; v += sight(p.items, c); if (v < 90) N.push({ p, c, v }); } yield; }
    if (!N.length) return []; N.sort((a, b) => a.v - b.v); /* the free floor is dear to measure: only for the ones that can still win */
    const F = []; let k = 0; for (const q of N) { if (F.length >= width * 3 && F[width * 2] !== undefined && F.reduce((s, f) => s + (f.v <= q.v), 0) >= width * 2) break; F.push({ items: q.p.items.concat([q.c]), v: q.v + crowd(sc, q.p.items, q.c) }); if (++k % 24 === 0) yield; }
    F.sort((a, b) => a.v - b.v); /* not all plans may start with the same place of the first piece */ const cnt = {}, m = Math.ceil(width / 4), n = base.length; P = []; for (const q of F) { const f = q.items[n], z = [Math.round(f.x / 40), Math.round(f.y / 40), f.r].join(); if ((cnt[z] = (cnt[z] || 0) + 1) > m) continue; P.push(q); if (P.length >= width) break; }
  } return P;
}
/* a rug under its group, never under an opening door or half under a cupboard; without a group on the open floor (children) */
const LIES = ['sofa', 'bed', 'table', 'coffee', 'chair', 'night', 'pouf', 'seat', 'desk'];
function rug(sc, items, it, used) {
  const L = items.slice().sort((a, b) => (role(b) === 'sofa') - (role(a) === 'sofa')), u = new Set(used), p = L.find(i => !u.has(i.id) && ['sofa', 'bed', 'table'].includes(role(i))); let r = null;
  if (sc.room.type === 'kids') { const f = openFloor(sc.room, items); if (f.w >= f.d ? f.w < it.w + 10 || f.d < it.d + 10 : f.d < it.w + 10 || f.w < it.d + 10) return null; r = { ...it, x: f.x + f.w / 2, y: f.y + f.d / 2, r: f.w >= f.d ? 0 : 90 }; } else r = layRug(sc, L, { ...it, x: -1e4, y: -1e4 }, u);
  if (r.x < -9e3 || clash(sc, [], r) || p && role(p) === 'table' && sc.room.type !== 'kids' && dist([p.x, p.y], [r.x, r.y]) > 12 || p && role(p) === 'table' && (r.w < p.w + 50 || r.d < p.d + 50)) return null;
  for (const d of sc.doors) for (const l of d.leaves) if (swingHit(l, r) > 1) return null; for (const i of items) if ((!LIES.includes(role(i)) || role(i) === 'table' && i !== p) && parts(i).some(q => overlap(q, r) > 3)) return null; if (p) used.add(p.id); return r;
}
/* what the engine says: orange warnings, the narrowest way; null = something red */
function look(sc, items, W, least) { const L = solid(items), m = L.length ? judge(sc, L, W) : { warnings: [], m: W.run([]) }; return m.warnings.some(w => w.red || w.kind === 'window') || m.m.cm < least - 0.5 ? null : { cm: m.m.cm, orange: m.warnings.length, stops: m.m.stops }; }

/* ---------- the kitchen: units side by side along a wall ---------- */
/* free stretches of a wall for something deep d and high h, [from, to] */
function stretches(sc, w, d, h, items = []) {
  const step = 5, thin = 4, at = s => { const c = onWall(w, s, d / 2 + 0.05); return { id: '?', kind: 'counter', x: c[0], y: c[1], r: facing(w.n), w: thin, d, h }; }, ok = s => { const q = at(s); return !clash(sc, items, q) && !hides(sc, q); }, out = []; let a = null; const n = Math.ceil((w.len - thin) / step), S = i => thin / 2 + Math.min(i * step, w.len - thin), edge = (good, bad) => { for (let k = 0; k < 7; k++) { const m = (good + bad) / 2; if (ok(m)) good = m; else bad = m; } return good; };
  for (let i = 0; i <= n; i++) { const g = ok(S(i)); if (g && a === null) a = i ? edge(S(i), S(i - 1)) - thin / 2 : 0; if (!g && a !== null) { out.push([a, edge(S(i - 1), S(i)) + thin / 2]); a = null; } } if (a !== null) out.push([a, w.len]); return out.map(q => [Math.ceil(q[0] - 0.01), Math.floor(q[1] + 0.01)]).filter(q => q[1] - q[0] > 40);
}
const unit = (sc, w, kind, wide, at) => { const K = KINDS[kind], d = kind === 'fridge' ? Math.min(66, K.d[2]) : 62, c = onWall(w, at + wide / 2, d / 2); return make(kind, { x: c[0], y: c[1], r: facing(w.n), w: wide, d, guess: true, lock: false }); };
/* which units for a run of this length: fridge, worktop, sink, worktop, cooker, worktop */
function units(L, tall = true) { const T = tall ? [[340, [60, 60, 80, 80, 60, 0]], [300, [60, 0, 80, 100, 60, 0]], [270, [60, 0, 60, 90, 60, 0]], [240, [60, 0, 60, 60, 60, 0]], [210, [60, 0, 50, 50, 50, 0]], [185, [60, 0, 50, 30, 45, 0]]] : [[260, [0, 60, 80, 60, 60, 0]], [200, [0, 0, 80, 60, 60, 0]], [170, [0, 0, 60, 50, 60, 0]], [140, [0, 0, 50, 40, 50, 0]]]; for (const [n, u] of T) if (L >= n) { const r = u.slice(); let rest = Math.min(L, tall ? 420 : 360) - r.reduce((a, b) => a + b, 0); const more = (i, max) => { const v = Math.min(rest, max - r[i]); if (r[i] + v >= 25) { r[i] += v; rest -= v; } }; more(3, 110); more(5, 60); more(1, 90); more(5, 90); return r; } return null; }
const NAMES = ['fridge', 'counter', 'sink', 'counter', 'hob', 'counter'];
/* all kitchens along one wall (n = 1) or along two that face each other (n = 2), best first */
function* kitchens(sc, n, limit = 14) {
  const out = [], mid = sc.glass[0], lay = (w, s, e, u, names, flip) => { const L = [], sum = u.reduce((a, b) => a + b, 0); let at = s; /* close to the corner it starts from */ if (e >= w.len - 1 && s > 1) at = e - sum; const U = u.map((v, i) => [names[i], v]).filter(q => q[1]); if (flip) U.reverse(); for (const [k, v] of U) { L.push(unit(sc, w, k, v, at)); at += v; } return L; };
  const mark = (w, L) => { let v = 0; for (const q of L) { if (hides(sc, q) || clash(sc, [], q)) return 1e9; if (q.kind === 'sink' && mid) v += Math.min(4, dist(mid.m, [q.x, q.y]) * 0.012); if (q.kind === 'hob' && mid && mid.w === w && dist(mid.m, [q.x, q.y]) < 80) v += 4; if (q.kind === 'fridge') { const s = (q.x - w.a[0]) * w.t[0] + (q.y - w.a[1]) * w.t[1]; v += Math.min(s, w.len - s) > 40 ? 3 : 0; } if (q.kind === 'counter') v -= q.w * 0.02; } return v; };
  if (n === 1) for (const w of sc.ws) { for (const [s, e] of stretches(sc, w, 62, 90)) { const u = units(e - s); if (u) for (const f of [false, true]) { const L = lay(w, s, e, u, NAMES, f), v = mark(w, L); if (v < 1e8) out.push({ items: L, v }); } } yield; }
  else for (const a of sc.ws) for (const b of sc.ws) { if (a.n[0] * b.n[0] + a.n[1] * b.n[1] > -0.999) continue; const gap = (b.a[0] - a.a[0]) * a.n[0] + (b.a[1] - a.a[1]) * a.n[1]; if (gap < 124 + 80) continue; for (const [s, e] of stretches(sc, a, 62, 90)) { const u = units(e - s, false); if (!u) continue; for (const f of [false, true]) { const L = lay(a, s, e, u, NAMES, f); if (mark(a, L) > 1e8) continue; for (const [p, q] of stretches(sc, b, 66, 90, L)) for (const g of [false, true]) { const c = Math.min(240, q - p - 60); if (c < 0) continue; const M = lay(b, p, q, [60, c >= 40 ? c : 0], ['fridge', 'counter'], g); if (mark(b, M) < 1e8 && !M.some(i => clash(sc, L, i))) out.push({ items: L.concat(M), v: mark(a, L) + mark(b, M) }); } } } yield; }
  return out.sort((a, b) => a.v - b.v).slice(0, limit);
}

/* ---------- the numbers behind a version ---------- */
/* the largest free rectangle on the floor, on a net of 10 cm: every square of it is really empty and no door opens over it, so it is never too large */
const doorFloor = room => scene({ ...room, items: [] }).doors.flatMap(d => d.leaves.length ? [{ x: onWall(d.w, 0, d.o.w / 2)[0] + d.w.t[0] * (d.o.at + d.o.w / 2), y: onWall(d.w, 0, d.o.w / 2)[1] + d.w.t[1] * (d.o.at + d.o.w / 2), w: d.o.w, d: d.o.w, r: facing(d.w.n) }] : []);
export function openFloor(room, items) {
  const g = 10, B = bounds(room.poly), X = Math.floor((B[2] - B[0] + 0.01) / g), Y = Math.floor((B[3] - B[1] + 0.01) / g), S = solid(items).flatMap(parts).concat(doorFloor(room)), H = new Array(X).fill(0); let best = [0, 0, 0, 0, 0];
  for (let j = 0; j < Y; j++) { for (let i = 0; i < X; i++) { const q = { x: B[0] + (i + 0.5) * g, y: B[1] + (j + 0.5) * g, w: g, d: g, r: 0 }; H[i] = inside(room.poly, q.x, q.y) && [[-4.9, -4.9], [4.9, -4.9], [4.9, 4.9], [-4.9, 4.9]].every(c => inside(room.poly, q.x + c[0], q.y + c[1])) && !S.some(s => overlap(s, q) > 0.1) ? H[i] + 1 : 0; }
    const st = []; for (let i = 0; i <= X; i++) { const h = i < X ? H[i] : 0; let from = i; while (st.length && st[st.length - 1][1] >= h) { const [s, k] = st.pop(), a = k * (i - s); if (a > best[0] || a === best[0] && Math.min(k, i - s) > Math.min(best[1], best[2])) best = [a, i - s, k, s, j]; from = s; } st.push([from, h]); } }
  return { w: best[1] * g, d: best[2] * g, x: B[0] + best[3] * g, y: B[1] + (best[4] - best[2] + 1) * g };
}
const STORE = ['wardrobe', 'dresser', 'sideboard', 'bookcase', 'shelf', 'shoes'], sum = (L, f, k = 'w') => Math.round(L.filter(f).reduce((s, i) => s + i[k], 0));
const TELL = {
  pass: (sc, L, m) => ({ cm: Math.round(Math.min(200, m.cm)) }), free: (sc, L) => ({ sqm: Math.floor((area(sc.poly) - foot(L)) / 1000) / 10 }), seats: (sc, L) => ({ n: facts(sc, solid(L).filter(i => role(i) !== 'table')).seats }), table: (sc, L) => ({ n: facts(sc, solid(L).filter(i => role(i) === 'table').concat(solid(L).filter(i => role(i) !== 'table' && !seatsOf(i)))).seats }),
  tv: (sc, L) => { const s = L.find(i => role(i) === 'sofa'), t = L.find(i => i.kind === 'tv'); if (!s || !t) return null; const l = toLocal(s, t.x, t.y), eye = l[1] - s.d / 2 + 45; /* 45 cm behind the front edge of the sofa sits the head; diagonal = distance / 1.6 */ return angleDiff(s.r, t.r) > 170 && eye > 80 ? { cm: Math.round(eye / 5) * 5, inch: Math.floor(eye / 1.6 / 2.54) } : null; },
  store: (sc, L) => ({ cm: sum(L, i => STORE.includes(i.kind)) }), books: (sc, L) => ({ cm: sum(L, i => i.kind === 'bookcase') }), chest: (sc, L) => ({ cm: sum(L, i => STORE.concat('console').includes(i.kind)) }), coats: (sc, L) => ({ cm: sum(L, i => i.kind === 'coat') }), bench: (sc, L) => ({ cm: sum(L, i => i.kind === 'bench') }), worktop: (sc, L) => ({ cm: sum(L, i => i.kind === 'counter' || i.kind === 'island') }),
  desk: (sc, L) => { const G = sc.glass, D = L.filter(i => i.kind === 'desk'); if (!D.length) return null; if (!G.length) return { cm: Math.round(D[0].w), bare: true }; return { cm: Math.round(Math.min(...D.map(i => Math.min(...G.map(g => { const s = Math.max(g.o.at, Math.min(g.o.at + g.o.w, (i.x - g.w.a[0]) * g.w.t[0] + (i.y - g.w.a[1]) * g.w.t[1])), p = onWall(g.w, s); return Math.max(0, dist(p, [i.x, i.y]) - reach(i, [(i.x - p[0]) / (dist(p, [i.x, i.y]) || 1), (i.y - p[1]) / (dist(p, [i.x, i.y]) || 1)])); }))))) }; }, desks: (sc, L) => ({ n: L.filter(i => i.kind === 'desk').length }),
  bedw: (sc, L) => { const B = L.filter(i => role(i) === 'bed'); return B.length ? { cm: Math.max(...B.map(i => i.w)) } : null; }, play: (sc, L) => { const f = openFloor(sc.room, L); return f.w >= 80 && f.d >= 80 ? { w: Math.max(f.w, f.d), d: Math.min(f.w, f.d) } : null; }, beds: (sc, L) => ({ n: L.filter(i => role(i) === 'bed').length }), guest: (sc, L) => { const s = L.find(i => role(i) === 'sofa' || role(i) === 'bed'); return s ? { cm: Math.round(role(s) === 'bed' ? s.d : s.w) } : null; },
  between: (sc, L) => { const a = L.find(i => i.kind === 'sink'), b = L.find(i => i.kind === 'fridge'); if (!a || !b) return null; const l = toLocal(a, b.x, b.y); return { cm: Math.round(l[1] - a.d / 2 - b.d / 2) }; }, showerw: (sc, L) => { const s = L.find(i => i.kind === 'shower'); return s ? { w: s.w, d: s.d } : null; }, tubw: (sc, L) => { const s = L.find(i => i.kind === 'bath'); return s ? { cm: s.w } : null; }, washer: (sc, L) => L.some(i => i.kind === 'washer') ? { n: 1 } : null
};

/* ---------- one version ---------- */
function* build(sc, plan, was, Q, W, A) {
  const wants = plan.must.map(sizes); if (wants.some(w => !w.length)) return null; const top = Math.max(1, ...wants.map(w => w.length)); let tight = null, got = null;
  const bases = !plan.run ? [{ items: [], v: 0 }] : sc['kit' + plan.run] || (sc['kit' + plan.run] = yield* kitchens(sc, plan.run)); if (!bases.length) return null; if (was && plan.run && !wants.length) for (const b of bases) if (was.some(w => w.kind === 'sink' && b.items.some(i => i.kind === 'sink' && near(i, w)))) b.v += 2;
  for (let lv = 0; lv < top && !got; lv++) {
    const todo = wants.map(w => piece(w[Math.min(lv, w.length - 1)])).sort((a, b) => ORDER[role(a)] - ORDER[role(b)] || b.w * b.d - a.w * a.d); if ((foot(todo) + foot(bases[0].items)) / A > 0.5 && lv < top - 1) continue; // far too full: do not even try
    let P = []; for (const b of bases.slice(0, wants.length > 2 ? 2 : wants.length ? 3 : 14)) { const L = todo.length ? yield* beam(sc, b.items, todo, plan.run ? 7 : 12, was) : [b]; for (const p of L) P.push({ items: p.items, v: p.v + b.v }); }
    P.sort((a, b) => a.v - b.v); for (const p of P.slice(0, 14)) { p.cm = Q.run(p.items).cm; p.v += toll(p.cm) - Math.min(p.cm, 110) * 0.05; yield; } P = P.slice(0, 14).filter(p => p.cm >= RED - 0.5).sort((a, b) => a.v - b.v);
    let n = 0; for (const p of P) { if (n++ > 7) break; const l = look(sc, p.items, Q, RED); yield; if (!l) continue; if (l.cm >= FINE - 0.5 && !l.orange) { got = p; break; } const v = p.v + l.orange * 8; if (!tight || lv - tight.lv >= 2 && v < tight.v || lv === tight.lv && v < tight.v) tight = { ...p, v, lv }; } if (!got && tight && lv - tight.lv >= 2) break;
  }
  const p = got || tight; if (!p) return null; let items = p.items.slice(), now = look(sc, items, Q, RED); if (!now) return null; const least = now.cm >= 95 ? Math.min(90, now.cm) : now.cm >= FINE - 0.5 ? FINE : Math.floor(now.cm), extra = [];
  /* the rest, one by one, only where it disturbs nothing */
  const rugs = [], used = new Set(); for (const m of plan.may) {
    const S = sizes(m); if (!S.length) continue; if (KINDS[S[0].kind].flat) { rugs.push(S); continue; } let done = false; for (const q of S) { if (done) break; const it = piece(q); if ((foot(items) + it.w * it.d) / A > 0.44) continue; const L = []; for (const c of spots(sc, items, it)) if (!clash(sc, items, c) && !hides(sc, c) && squeeze(sc, items, c) < 0.6) { c.v = worth(sc, items, c); if (c.v < 16) L.push(c); } L.sort((a, b) => a.v - b.v); yield; const tried = []; for (const c of L) { if (tried.length > 2) break; if (tried.some(t => near(t, c))) continue; tried.push(c); const { v, ...it2 } = c, l = look(sc, items.concat([it2]), Q, least); yield; if (l && l.orange <= now.orange) { items.push(it2); extra.push(it2); now = l; done = true; break; } } }
  }
  /* the last word has the fine net */
  let end = look(sc, items, W, RED); while (!end && extra.length) { const x = extra.pop(); items = items.filter(i => i !== x); end = look(sc, items, W, RED); } if (!end) return null;
  for (const S of rugs) for (const q of S) { const r = rug(sc, solid(items), piece(q), used); if (r) { items.push(r); break; } }
  return { items: items.map(i => ({ ...i, x: Math.round(i.x * 100) / 100, y: Math.round(i.y * 100) / 100 })), look: end };
}

/* The answer for a whole room: { plans: [{ key, items, cm, tight, facts: [{ k, ...numbers }] }], small }. small = { lack: { kind, w, cm, side } | null, items } when none of the versions goes in. */
export function* furnish(room) {
  const type = TYPE[room.type] ? room.type : 'living', T = TYPE[type], sc = scene({ ...room, items: [] }), Q = new Walk(sc, 10), W = new Walk(sc), A = area(room.poly), out = [], was = []; let keys = Object.keys(T.plans); if (type === 'kitchen') keys = A > 135000 ? ['line', 'island', 'eat', 'sides'] : ['line', 'sides', 'eat', 'island'];
  for (const k of keys) {
    if (out.length >= LIMIT) break; const p = T.plans[k], r = yield* build(sc, p, was, Q, W, A); if (!r) continue; if (out.some(o => alike(o.items, r.items))) continue; const S = solid(r.items), F = []; for (const f of p.show) { const v = TELL[f](sc, S, r.look); if (v && Object.values(v).every(n => n === true || n > 0 || f === 'desk')) F.push({ k: f, ...v }); }
    out.push({ key: k, items: r.items, cm: Math.round(Math.min(200, r.look.cm)), tight: r.look.cm < FINE - 0.5 || r.look.orange > 0, facts: F }); was.push(...r.items.filter(i => ['bed', 'sofa', 'table'].includes(role(i)) || i.kind === 'sink')); yield out;
  }
  let small = null; if (!out.length) { const it = piece(sizes(T.key)[0]), f = fitNow({ ...room, items: [] }, it), r = yield* build(sc, { must: [], may: T.bits }, null, Q, W, A); small = { lack: f.state === 'no' && f.lack ? { kind: it.kind, w: it.w, d: it.d, cm: f.lack.cm, side: f.lack.side } : null, items: r ? r.items : [] }; }
  return { type, plans: out, small };
}
/* the same set of things in nearly the same places */
const alike = (a, b) => { const A = solid(a), B = solid(b); return A.length === B.length && A.every(i => B.some(k => k.kind === i.kind && Math.abs(k.w - i.w) < 12 && near(i, k))); };
/* all at once, for tests */
export const furnishNow = room => { const g = furnish(room); for (; ;) { const x = g.next(); if (x.done) return x.value; } };

/* ---------- asking: the newest question wins, an older one gives null ---------- */
let worker = null, serial = 0, off = typeof Worker === 'undefined'; const open = new Map();
const here = async (room, still, part) => { const g = furnish(room); let t = performance.now(); for (; ;) { const x = g.next(); if (x.done) return x.value; if (x.value && part) part({ type: room.type, plans: x.value.slice(), small: null, part: true }); if (performance.now() - t > 14) { await new Promise(r => setTimeout(r)); if (!still()) return null; t = performance.now(); } } };
const stopWorker = () => { off = true; if (worker) worker.terminate(); worker = null; for (const [id, j] of open) { open.delete(id); here(j.room, () => id === serial, j.part).then(j.yes, j.no); } };
export function warmUp() { if (off || worker) return; try { worker = new Worker(new URL('./starter.js', import.meta.url), { type: 'module' }); let up = false; const t = setTimeout(() => { if (!up) stopWorker(); }, 6000); worker.onmessage = e => { up = true; clearTimeout(t); const { id, out, part, error } = e.data, j = open.get(id); if (!j) return; if (part) { if (j.part) j.part(part); return; } open.delete(id); if (error) here(j.room, () => id === serial, j.part).then(j.yes, j.no); else j.yes(out); }; worker.onerror = e => { if (e.preventDefault) e.preventDefault(); stopWorker(); }; } catch { off = true; } }
/* part(answer so far) is called after each version */
export function ready(room, part) { const id = ++serial, q = JSON.parse(JSON.stringify({ type: room.type, poly: room.poly, openings: room.openings, h: room.h })); for (const [k, j] of open) { open.delete(k); j.yes(null); } warmUp(); return new Promise((yes, no) => { if (off) { here(q, () => id === serial, part).then(yes, no); return; } open.set(id, { room: q, yes, no, part }); worker.postMessage({ id, room: q }); }); }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let newest = 0; self.onmessage = async e => { const { id, room } = e.data; newest = id; try { const out = await here(room, () => newest === id, part => self.postMessage({ id, part })); if (out) self.postMessage({ id, out }); } catch (x) { self.postMessage({ id, out: null, error: String(x && x.stack || x) }); } }; self.postMessage({ id: 0 });
}

/* Rooms as RoomPlan writes them, made by hand here with known sizes: turned, shuffled, with noise, with a missing wall. No real scan of a phone is among them. */
import assert from 'node:assert/strict';
import { read } from '../site/js/roomplan.js';
import { walls, bounds } from '../site/js/geom.js';
import { clean, pack, unpack } from '../site/js/share-code.js';

let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
/* P: corners in cm, seen from above, y down. turn: how the phone's own axes lie */
function scan(P, { turn = 0, noise = 0, skip = [], conf = 'high', H = 260, edges, doors = [], windows = [], objects = [], flat = true, tops } = {}) {
  const c = Math.cos(turn), s = Math.sin(turn), W = p => [(p[0] * c - p[1] * s) / 100 + 1.7, (p[0] * s + p[1] * c) / 100 - 3.1], enc = m => flat ? m : [m.slice(0, 4), m.slice(4, 8), m.slice(8, 12), m.slice(12)];
  const face = (a, b, y0, h, cat, cf = conf, d = 0) => { const p = W(a), q = W(b), l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; return { identifier: 'S' + Math.random(), category: cat, confidence: { [cf]: {} }, dimensions: [l, h / 100, d / 100], transform: enc([u[0], 0, u[1], 0, 0, 1, 0, 0, -u[1], 0, u[0], 0, (p[0] + q[0]) / 2, (y0 + h / 2) / 100 - 1.2, (p[1] + q[1]) / 2, 1]) }; }, jig = p => [p[0] + rnd() * noise, p[1] + rnd() * noise], at = (i, k) => { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * k / l, a[1] + (b[1] - a[1]) * k / l]; };
  const L = P.map((p, i) => ({ ...face(jig(p), jig(P[(i + 1) % P.length]), 0, H, { wall: {} }), completedEdges: edges ? edges(i) : ALL, ...(tops ? tops(i, H) : {}) })).filter((_, i) => !skip.includes(i)); L.sort(() => rnd());
  return { walls: L, doors: doors.map(([i, k, w, h, cf]) => face(at(i, k), at(i, k + w), 0, h, { door: { isOpen: false } }, cf)), windows: windows.map(([i, k, w, h, y]) => face(at(i, k), at(i, k + w), y, h, { window: {} })), openings: [], objects: objects.map(([kind, x, y, w, d, h]) => face([x - w / 2, y], [x + w / 2, y], 0, h, { [kind]: {} }, 'medium', d)), floors: [], version: 2 };
}
const ALL = ['top', 'bottom', 'left', 'right'].map(k => ({ [k]: {} })), lens = r => walls(r.poly).map(w => Math.round(w.len)).sort((a, b) => a - b), rect = [[0, 0], [420, 0], [420, 310], [0, 310]], ell = [[0, 0], [500, 0], [500, 220], [300, 220], [300, 400], [0, 400]];

/* a plain room, whatever way the phone was turned */
for (const turn of [0, 0.4, 1.9, 3.3, 5.1]) { const q = read(scan(rect, { turn, doors: [[2, 60, 82, 203]], windows: [[0, 100, 140, 120, 90]], objects: [['sofa', 210, 262, 218, 90, 84]] })); assert(q.ok, q.why); assert.deepEqual(lens(q.room), [310, 310, 420, 420]); assert.deepEqual([q.openings, q.items, q.missing.length], [2, 1, 0]);
  const w = q.room.openings.find(o => o.kind === 'window'), d = q.room.openings.find(o => o.kind === 'door'), W = walls(q.room.poly); assert.deepEqual([w.w, w.h, w.sill, d.w, d.h], [140, 120, 90, 82, 203]); assert.equal(Math.round(W[w.wall].len), 420); assert(Math.abs(w.at - 100) < 2 || Math.abs(w.at - 180) < 2); assert.notEqual(w.wall, d.wall);
  const s = q.room.items[0]; assert.equal(s.kind, 'sofa'); assert(s.r % 90 === 0); const b = bounds(q.room.poly); assert(s.x > 0 && s.x < b[2] && s.y > 0 && s.y < b[3]); assert.deepEqual(q.room.sure.walls.map(m => [m.s, m.e, !!m.gone])[0], ['lidar', walls(q.room.poly)[0].len > 400 ? 4.2 : 3.1, false]); assert.deepEqual([q.room.sure.h.v, !!q.room.sure.h.gone, q.room.sure.h.c, q.room.sure.walls[0].c], [260, false, 'high', 'high']);
  const r = clean(q.room); assert(r); assert.equal(r.guess.size, false); assert.equal(r.guess.height, false); assert.equal(r.sure.walls.filter(Boolean).length, 4); const back = unpack(pack(r)); assert.equal(back.sure.walls[0].s, 'lidar'); assert.equal(back.items[0].sure.w.e, 7); }
/* noise of a few centimetres, and the other way of writing a matrix */
for (let n = 0; n < 25; n++) { const q = read(scan(ell, { turn: n * 0.61, noise: 5, flat: n % 2 === 0, conf: ['high', 'medium', 'low'][n % 3] })); assert(q.ok, q.why); assert.equal(q.walls, 6); const L = lens(q.room), T = [180, 200, 220, 300, 400, 500]; L.forEach((v, i) => assert(Math.abs(v - T[i]) <= 9, L.join())); assert.equal(q.room.sure.walls[0].e, Math.max([3, 6, 12][n % 3], Math.round(walls(q.room.poly)[0].len / 10) / 10), 'never less than another LiDAR length'); assert.equal(q.room.sure.walls[0].c, ['high', 'medium', 'low'][n % 3], 'the word of the phone is kept beside it'); assert.equal(q.notes.includes('low'), n % 3 === 2); }
/* one wall was never scanned: the room closes with a straight line, and the line says that nobody saw it */
{ const q = read(scan(rect, { skip: [1], turn: 1 })); assert(q.ok, q.why); assert.deepEqual(lens(q.room), [310, 310, 420, 420]); assert.equal(q.missing.length, 1); assert(q.notes.includes('open')); assert.equal(q.room.sure.walls.filter(m => m.gone).length, 1); }
/* a wall whose end was not reached */
{ const q = read(scan(rect, { edges: i => i === 2 ? [{ top: {} }, { left: {} }] : [{ top: {} }, { bottom: {} }, { left: {} }, { right: {} }] })); assert(q.ok); assert.equal(q.missing.length, 1); }
/* the height is that of the lowest place, and counts only where the top of every wall was seen and all are equally high */
{ const top = o => read(scan(rect, o)).room.sure.h;
  assert.deepEqual([top({}).v, !!top({}).gone], [260, false]);
  const bare = scan(rect); for (const w of bare.walls) delete w.completedEdges; assert.equal(read(bare).room.sure.h.gone, true, 'no word about the top edge is no proof'); assert(read(bare).notes.includes('top'));
  const one = read(scan(rect, { edges: i => i === 3 ? ['left', 'right', 'bottom'] : ALL })); assert.equal(one.room.sure.h.gone, true, 'one top edge missing'); assert.equal(one.missing.length, 0);
  const slant = read(scan(rect, { tops: (i, H) => i === 1 ? { polygonCorners: [[-1.5, -H / 200, 0], [1.5, -H / 200, 0], [1.5, H / 200, 0], [-1.5, H / 200 - 0.7, 0]] } : {} })); assert.deepEqual([slant.room.h, slant.room.sure.h.gone], [190, true], 'a slanting wall'); assert(slant.notes.includes('slope'));
  const low = scan(rect), w = low.walls[2], cut20 = w.dimensions[1] - 2.2; w.dimensions[1] = 2.2; w.transform[13] -= cut20 / 2; const q = read(low); assert.deepEqual([q.room.h, q.room.sure.h.gone], [220, true], 'one lower wall'); }
/* a ceiling that nobody pointed at is not a measured ceiling */
{ const q = read(scan(rect, { edges: () => ['left', 'right'] })); assert.equal(q.room.sure.h.gone, true); }
/* the envelope of the companion, and what is no scan at all */
{ const q = read({ app: 'pithami', format: 'roomplan', made: '2026-12-29T10:00:00Z', stopped: true, hints: ['moveCloseToWall', 7], captured: scan(rect) }); assert(q.ok); assert.equal(q.room.sure.walls[0].t, Date.parse('2026-12-29T10:00:00Z')); assert(q.notes.includes('stopped')); assert.deepEqual(q.hints, ['moveCloseToWall']); }
for (const bad of [null, 5, {}, { walls: [] }, { walls: [{}, {}, {}] }, { captured: {} }, { walls: scan(rect).walls.slice(0, 2) }, { walls: scan(rect).walls.map(w => ({ ...w, transform: Array(16).fill('x') })) }]) assert.equal(read(bad).ok, false);
console.log('PASS scans of a LiDAR phone: turned, noisy, open, unfinished; every length keeps its margin and source');

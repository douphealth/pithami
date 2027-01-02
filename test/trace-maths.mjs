/* The sums behind "I have a floor plan", against cases whose answer is known, also those where the answer is no. No browser needed: node trace-maths.mjs */
import * as W from '../site/js/trace-worker.js'; import * as T from '../site/js/trace.js'; import { clean } from '../site/js/share-code.js'; import { area, bounds } from '../site/js/geom.js';
let bad = 0, n = 0; const ok = (v, why) => { n++; if (!v) { bad++; console.log('  WRONG: ' + why); } }, near = (a, b, d = 0.01) => Math.abs(a - b) <= d, box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], same = (p, q, d = 0.6) => p && q && p.length === q.length && q.some((_, s) => p.every((a, i) => Math.hypot(a[0] - q[(i + s) % q.length][0], a[1] - q[(i + s) % q.length][1]) <= d));
const test = (name, f) => { const b = bad; f(); console.log((b === bad ? 'ok    ' : 'FAIL  ') + name); };
/* a drawing in memory: dark on white */
const sheet = (w, h) => { const d = new Uint8Array(w * h); return { w, h, d, bar(x0, y0, x1, y1, v = 255) { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[y * w + x] = v; return this; } }; };
const lines = s => { const ink = new Uint8Array(s.d.length); for (let i = 0; i < ink.length; i++) ink[i] = s.d[i] > 100 ? 1 : 0; const R = W.runs(ink, s.w, s.h); return { w: s.w, h: s.h, ink, H1: R.H, V1: R.V }; };
/* two rooms, 400 × 300 and 200 × 300 dots clear, walls 10 thick, a door of 80 between them and one to the outside, a window of 120 */
const two = () => sheet(720, 420).bar(50, 50, 680, 60).bar(50, 360, 680, 370).bar(50, 50, 60, 370).bar(670, 50, 680, 370).bar(460, 50, 470, 370).bar(460, 200, 470, 280, 0).bar(200, 360, 280, 370, 0).bar(550, 50, 670, 60, 0).bar(550, 50, 670, 51).bar(550, 54, 670, 55).bar(550, 59, 670, 60);

test('four corners to a straight sheet and back', () => {
  const q = [[100, 80], [900, 140], [860, 700], [60, 620]], m = W.toQuad(q), i = W.invert(m); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach((p, k) => { const z = W.at(m, ...p); ok(near(z[0], q[k][0], 0.001) && near(z[1], q[k][1], 0.001), 'corner ' + k + ' ' + z); const b = W.at(i, ...q[k]); ok(near(b[0], p[0], 1e-6) && near(b[1], p[1], 1e-6), 'back ' + b); });
  const a = T.at(T.invert(m), 480, 390), b = W.at(i, 480, 390); ok(near(a[0], b[0], 1e-9) && near(a[1], b[1], 1e-9), 'page and worker do not agree');
});
test('the shape of the sheet comes out of the corners', () => {
  /* an A4 sheet (297 × 210) seen by a camera: turned, then flattened with a lens of 1000 dots */
  const see = (w, h, ax, ay, f = 1000, D = 900) => { const c = Math.cos, s = Math.sin; return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => { const y1 = y * c(ax), z1 = y * s(ax), x2 = x * c(ay) + z1 * s(ay), z2 = -x * s(ay) + z1 * c(ay) + D; return [500 + f * x2 / z2, 400 + f * y1 / z2]; }); };
  for (const [ax, ay] of [[0, 0], [0.3, 0], [0.25, 0.3], [-0.2, 0.4]]) { const r = W.ratio(see(297 * 2, 210 * 2, ax, ay), 1000, 800, 0, true); ok(near(r, 297 / 210, 0.03), `A4 turned ${ax}, ${ay}: ${r}`); }
  const r = W.ratio(see(500, 500, 0.3, 0.2), 1000, 800, 0, false); ok(near(r, 1, 0.06), 'a square is not made into paper: ' + r);
});
test('one length gives all others', () => {
  const D = { first: { a: [100, 100], b: [300, 100], cm: 400 }, second: null, both: false }, k = T.scaleOf(D); ok(near(k.cm, 2) && near(k.sx, 2) && near(k.sy, 2), JSON.stringify(k)); ok(near(T.spanCm({ a: [0, 0], b: [30, 40] }, k), 100), 'a slanting line'); ok(near(area(T.polyCm(box(0, 0, 200, 150), k)), 400 * 300), 'square metres');
  ok(T.scaleOf({ first: null }) === null && T.scaleOf({ first: { a: [0, 0], b: [10, 0], cm: 0 } }) === null, 'no length, no scale');
});
test('two lengths: they agree, nearly, not at all', () => {
  const D = cm => ({ first: { a: [0, 0], b: [200, 0], cm: 400 }, second: { a: [0, 0], b: [0, 150], cm } }); ok(T.compare(D(300)).level === 0, 'equal'); ok(T.compare(D(303)).level === 0, '1 % is nothing'); ok(T.compare(D(309)).level === 1, '3 % is said'); const c = T.compare(D(360)); ok(c.level === 2 && near(c.by, 300) && near(c.cm, 60), '20 % is a no: ' + JSON.stringify(c)); ok(T.compare({ first: D(1).first, second: null }) === null, 'nothing to compare');
});
test('two lengths that contradict each other give no rooms', () => {
  const D = cm => ({ first: { a: [0, 0], b: [200, 0], cm: 400 }, second: { a: [0, 0], b: [0, 150], cm }, both: false, rooms: [{ id: 'a', poly: box(0, 0, 200, 150), type: 'living' }], doors: [], names: {} }), make = d => T.toRooms(d, () => 'R', i => 'r' + i), worst = L => Math.max(...L.flatMap(r => r.sure.walls.map(m => m.e)));
  ok(T.clash(D(900)) && make(D(900)).length === 0, '400 and 900 on one drawing'); ok(!T.clash(D(300)) && make(D(300)).length === 1, 'they agree'); const e = worst(make(D(309))); ok(e >= 400 * 0.045, 'the doubt of every wall is at least as large as the difference that is let through: ' + e); ok(!T.clash({ ...D(300), second: null }), 'one length cannot contradict itself');
});
test('both lengths true at once', () => {
  const D = { first: { a: [0, 0], b: [200, 0], cm: 400 }, second: { a: [0, 0], b: [0, 150], cm: 309 }, both: true }, k = T.scaleOf(D); ok(near(T.spanCm(D.first, k), 400, 0.5) && near(T.spanCm(D.second, k), 309, 0.5), JSON.stringify(k));
  const E = { ...D, second: { a: [0, 0], b: [150, 0], cm: 309 } }, e = T.scaleOf(E); ok(isFinite(e.sx) && isFinite(e.sy) && e.sx > 0 && e.sy > 0 && near(e.sx, e.sy, 0.2), 'two lengths the same way cannot stretch the other way: ' + JSON.stringify(e));
});
test('a tap on a wall gives it from corner to corner', () => {
  const I = lines(two()), a = T.lineAt(I, 150, 56, 14); ok(a && near(Math.abs(a.b[0] - a.a[0]), 400, 14), 'upper wall of the left room ' + JSON.stringify(a)); const s = T.spanAt(I, 250, 120, true); ok(s && near(s.b[0] - s.a[0], 400, 2), 'across the room ' + JSON.stringify(s)); ok(T.lineAt(I, 250, 200, 10) === null, 'in the open there is no line');
  const w = T.wallsAt([{ poly: box(60, 60, 460, 360) }], 250, 52, 20); ok(w.length === 1 && near(w[0].b[0] - w[0].a[0], 400), 'the wall of a found room'); ok(!T.wallsAt([{ poly: box(60, 60, 460, 360) }], 250, 200, 20).length, 'too far from any wall');
});
test('a tap in a room gives its four walls, outside it gives nothing', () => { const I = lines(two()); ok(same(T.rectAt(I, 220, 150), box(60, 60, 460, 360), 3), 'left room ' + JSON.stringify(T.rectAt(I, 220, 150))); ok(same(T.rectAt(I, 560, 300), box(470, 60, 670, 360), 3), 'right room ' + JSON.stringify(T.rectAt(I, 560, 300))); ok(T.rectAt(I, 700, 400) === null, 'outside'); ok(T.rectAt(lines(sheet(400, 300)), 200, 150) === null, 'white paper'); });
test('a shape drawn by hand settles on the walls', () => { const I = lines(two()), p = T.neat(I, [[56, 64], [466, 57], [463, 366], [55, 363]], 14); ok(same(p, box(60, 60, 460, 360), 1.1), JSON.stringify(p)); });
test('pulling corners and walls', () => {
  const p = box(0, 0, 400, 300); ok(same(T.moveCorner(p, 2, 380, 250), box(0, 0, 380, 250)), 'corner'); ok(same(T.moveWall(p, 1, 350, 99), box(0, 0, 350, 300)), 'wall'); ok(T.moveWall(p, 1, -50, 0) === p, 'a wall cannot be pushed through the other side'); ok(T.moveCorner(p, 2, -10, 250) === p, 'nor a corner'); ok(T.fair(p) && !T.fair([[0, 0], [100, 100], [100, 0], [0, 100]]), 'crossing walls are no room');
  const d = T.carry(p, box(0, 0, 380, 300), [{ kind: 'door', wall: 0, at: 100, w: 80 }, { kind: 'window', wall: 0, at: 310, w: 90 }]); ok(d.length >= 1 && near(d[0].at, 100), 'the door stays'); ok(d.every(o => o.at + o.w <= 380.01), 'nothing sticks out of its wall: ' + JSON.stringify(d));
});
test('a step pulled flat is gone', () => {
  const step = y => [[0, 0], [100, 0], [100, y], [180, y], [180, 0], [400, 0], [400, 300], [0, 300]]; ok(same(T.trim(step(2), 5), box(0, 0, 400, 300)), 'a notch pulled back to its wall ' + JSON.stringify(T.trim(step(2), 5))); const n = step(60); ok(T.trim(n, 5) === n, 'a real notch stays'); ok(same(T.trim([[0, 0], [400, 0], [400, 3], [397, 3], [397, 300], [0, 300]], 5), box(0, 0, 397, 300), 4), 'a tiny corner goes'); const L = [[0, 0], [400, 0], [400, 150], [200, 150], [200, 300], [0, 300]]; ok(T.trim(L, 5) === L, 'an L stays an L');
  const d = T.resettle([[step(2), [{ kind: 'window', wall: 4, at: 50, w: 100 }]]], box(0, 0, 400, 300)); ok(d.length === 1 && d[0].wall === 0 && near(d[0].at, 230, 1), 'its window stays in its place ' + JSON.stringify(d));
});
test('two rooms become one', () => {
  const j = T.join(box(0, 0, 200, 300), box(210, 0, 400, 300), 40); ok(same(j, box(0, 0, 400, 300), 1), 'side by side ' + JSON.stringify(j)); const L = T.join(box(0, 0, 200, 300), box(210, 0, 400, 150), 40); ok(L && L.length === 6 && near(area(L), 200 * 300 + 200 * 150, 60), 'an L ' + JSON.stringify(L)); ok(T.join(box(0, 0, 200, 300), box(300, 0, 400, 300), 40) === null, 'too far apart'); ok(T.join(box(0, 0, 200, 300), box(210, 310, 400, 500), 40) === null, 'only corner to corner');
  const r = T.resettle([[box(0, 0, 200, 300), [{ kind: 'window', wall: 0, at: 50, w: 100 }, { kind: 'door', wall: 1, at: 100, w: 80 }]], [box(210, 0, 400, 300), [{ kind: 'door', wall: 3, at: 120, w: 80 }]]], box(0, 0, 400, 300)); ok(r.length === 1 && r[0].kind === 'window' && r[0].wall === 0 && near(r[0].at, 50), 'the door between them is gone, the window stays ' + JSON.stringify(r));
});
test('rooms and openings are found in a clean drawing', () => {
  const s = two(), R = W.findRooms(s.d, s.w, s.h, 1); ok(R.rooms.length === 2, R.rooms.length + ' rooms'); ok(same(R.rooms[0].poly, box(60, 60, 460, 360), 3) && same(R.rooms[1].poly, box(470, 60, 670, 360), 3), JSON.stringify(R.rooms.map(r => r.poly))); const d = R.rooms.flatMap(r => r.doors.map(o => o.kind)); ok(d.filter(k => k === 'door').length === 3 && d.filter(k => k === 'window').length === 1, 'openings: ' + d);
});
test('no house, no rooms', () => {
  ok(!W.findRooms(sheet(600, 400).d, 600, 400, 1).rooms.length, 'white paper'); let r = 5; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, noise = sheet(600, 400); for (let i = 0; i < noise.d.length; i++) noise.d[i] = rnd() * 60; ok(!W.findRooms(noise.d, 600, 400, 1).rooms.length, 'grey noise'); const text = sheet(600, 400); for (let y = 30; y < 370; y += 22) for (let x = 40; x < 560; x += 9) if (rnd() > 0.2) { text.bar(x, y, x + 2, y + 12); text.bar(x, y + (rnd() > 0.5 ? 0 : 10), x + 7, y + (rnd() > 0.5 ? 2 : 12)); } ok(!W.findRooms(text.d, 600, 400, 1).rooms.length, 'a page of writing gives ' + W.findRooms(text.d, 600, 400, 1).rooms.length); ok(!W.findRooms(sheet(600, 400).bar(100, 100, 500, 110).bar(100, 100, 110, 300).d, 600, 400, 1).rooms.length, 'two walls are no room');
});
test('what sticks to a wall in the drawing', () => {
  const M = new Uint8Array(500 * 400), bed = [[0, 0], [400, 0], [400, 300], [250, 300], [250, 255], [150, 255], [150, 300], [0, 300]]; ok(same(W.pockets(bed, M, 500, 400, 1), box(0, 0, 400, 300)), 'the bed is given back'); for (let y = 255; y < 300; y++) for (let x = 150; x < 250; x++) M[y * 500 + x] = 1; ok(W.pockets(bed, M, 500, 400, 1).length === 8, 'something solid stays'); const thin = bed.map(p => [p[0] === 250 ? 200 : p[0], p[1]]); ok(W.pockets(thin, new Uint8Array(200000), 500, 400, 1).length === 8, 'a pillar of 50 cm stays');
  const leaf = [[0, 0], [400, 0], [400, 300], [30, 300], [30, 220], [0, 220]], g = { across: true, j0: 300, j1: 310, rows: [[30, 110]], swing: { hinge: 0, side: 0, R: 80 } }; ok(same(W.behindDoors(leaf, [g], 1), box(0, 0, 400, 300)), 'the corner behind an open door'); ok(W.behindDoors(leaf, [], 1).length === 6, 'without a door it stays');
});
test('what kind of room, as a guess', () => { const k = { sx: 1, sy: 1, cm: 1 }, g = T.guessTypes([{ poly: box(0, 0, 500, 450), doors: [{ kind: 'balcony' }] }, { poly: box(0, 0, 380, 330), doors: [{ kind: 'door' }, { kind: 'window' }] }, { poly: box(0, 0, 500, 110), doors: [{ kind: 'door' }, { kind: 'door' }, { kind: 'door' }] }, { poly: box(0, 0, 170, 200), doors: [{ kind: 'door' }] }], k); ok(g[0] === 'living' && g[2] === 'hall' && g[3] === 'bath', g.join()); });
test('they become normal rooms at the right size and place', () => {
  const D = { first: { a: [100, 100], b: [300, 100], cm: 400 }, rooms: [{ k: 1, on: true, type: 'living', name: '', poly: box(100, 100, 300, 250), doors: [{ kind: 'door', wall: 1, at: 20, w: 40, swing: 'in', hinge: 'a' }] }, { k: 2, on: true, type: 'bath', name: 'Mine', poly: box(305, 100, 405, 250), doors: [] }] }, R = T.toRooms(D, k => k, 'abc'), b = bounds(R[0].poly); ok(R.length === 2 && near(b[2] - b[0], 400) && near(b[3] - b[1], 300), JSON.stringify(b)); ok(R[1].name === 'Mine' && R[0].home === R[1].home, 'name and home'); ok(near(R[1].place[0] - R[0].place[0], 410, 1), 'they keep their places: ' + R.map(r => r.place)); ok(new Set(R.map(r => r.id)).size === 2, 'own ids'); ok(R[0].openings.length === 1 && near(R[0].openings[0].w, 80, 1), 'the door has its width in cm ' + JSON.stringify(R[0].openings));
  const c = clean(JSON.parse(JSON.stringify(R[0]))); ok(c && c.home === R[0].home && c.place.join() === R[0].place.join(), 'home and place survive being kept'); ok(clean({ ...R[0], home: '<b>', place: [1, 2] }).home === undefined && clean({ ...R[0], place: ['x', 2] }).place === undefined && clean({ ...R[0], place: undefined }).home === undefined, 'nonsense is dropped'); const old = { ...R[0] }; delete old.home; delete old.place; const o = clean(old); ok(o && !('home' in o) && !('place' in o), 'an old room stays as it was');
});
console.log(bad ? `${bad} of ${n} checks are wrong` : `all ${n} checks are right`); process.exitCode = bad ? 1 : 0;

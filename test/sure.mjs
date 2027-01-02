/* The doubt of every length: kept, sent, read back, and never turned into a yes that is not earned. */
import assert from 'node:assert/strict';
import { firstRoom, make, setSize, blocked } from '../site/js/fit.js';
import { fitNow } from '../site/js/core.js';
import { clean, pack, unpack } from '../site/js/share-code.js';
import { pass } from '../site/js/path.js';
import { shipment, doubts, sure } from '../site/js/delivery.js';
import { measure } from '../site/js/quick-fit.js';
import { M, judge, full, list, spot, hardest, askFor, kindest, certain, askWay, confirmRoom, noteWalls, note, wallM, heightM, openM, itemM, wayM, SOURCES, soft } from '../site/js/sure.js';

/* the example of the specification: a door of 80 ± 3, a box of 78 ± 1 → -2 to +6 before any allowance. Never green, and the door is what to measure */
const c = { slack: 80 - 78, e: 3 + 1, need: 0, soft: false }; assert.deepEqual([c.slack - c.e, c.slack + c.e], [-2, 6]); assert.equal(judge(c), 'tight'); assert.equal(judge({ ...c, need: 6 }), 'tight');
const door = { kind: 'door', w: 80, h: 205, set: { w: 1, h: 1 }, sure: { w: M(80, 'cal', { e: 3 }), h: M(205, 'cal', { e: 3 }) } }, at = { w: wayM(door, 'w'), h: wayM(door, 'h') }, near = s => s.map(v => M(v, 'shop', { e: 1 }));
{ const wide = [78, 78, 190], r = certain(pass, door, wide, 0, at, near(wide)); assert.equal(pass(door, wide, 0).state, 'fits'); assert.equal(r.state, 'tight'); const q = askWay(r); assert.deepEqual([q.what, q.key], ['way', 'w']);
  const good = { w: M(80, 'tape', { ok: true }), h: M(205, 'tape', { ok: true }) }; assert.equal(certain(pass, door, wide, 0, good, near(wide)).state, 'fits'); assert.equal(certain(pass, door, wide, 3, good, near(wide)).state, 'tight');
  assert.equal(certain(pass, door, [90, 90, 190], 0, at, near([90, 90, 190])).state, 'no'); assert.equal(certain(pass, door, [82, 82, 190], 0, at, near([82, 82, 190])).state, 'tight'); }
/* a door nobody measured can never say yes, whatever its size; a clear no stays a no */
{ const g = { w: M(80, 'guess'), h: M(200, 'guess') }; assert.equal(certain(pass, door, [30, 40, 60], 3, g, near([30, 40, 60])).state, 'unsure'); assert.equal(certain(pass, door, [200, 150, 190], 3, g, near([200, 150, 190])).state, 'no'); }
/* a door whose width was measured: its usual height is no question for a sofa, but it is one for a tall piece */
{ const D = { kind: 'door', w: 95, h: 200 }, g = { w: M(95, 'tape', { ok: true }), h: M(200, 'guess') }, sofa = [228, 95, 83], tall = [90, 60, 185], T = s => s.map(v => M(v, 'tape', { ok: true })), a = certain(pass, D, sofa, 3, g, T(sofa)), b = certain(pass, D, [260, 80, 190], 3, g, T([260, 80, 190])); void tall;
  assert.equal(a.state, 'fits', 'the height of the door is asked for nothing'); assert.equal(askWay(a), null); assert.equal(b.state === 'fits', false, 'a piece as tall as the door needs its height'); if (b.state === 'unsure') assert.equal(askWay(b).key, 'h');
  const c = certain(pass, { ...D, w: 80 }, sofa, 3, { w: M(80, 'tape', { ok: true }), h: M(200, 'guess') }, T(sofa)); assert.equal(c.state, 'no', 'a measured door of 80 does not let 83 through'); const d = certain(pass, { ...D, w: 80 }, sofa, 3, { w: M(80, 'guess'), h: M(200, 'guess') }, T(sofa)); assert.deepEqual([d.state, askWay(d).key], ['unsure', 'w'], 'with a door nobody measured the width is asked, not the height'); }
/* 200 × 65 × 190 at a measured door of 80 × 185 */
{ const o = { kind: 'door', w: 80, h: 185, set: { w: 1, h: 1 } }, s = [200, 65, 190], r = shipment([o], [s], 3, sure(pass, firstRoom(), s.map(v => M(v, 'typed')))); assert.equal(r.state, 'no'); }

/* limits, sources, times */
assert.deepEqual(full(M(80, 'cal', { e: 3, t: Date.UTC(2026, 11, 29) })), { value: 80, low: 77, high: 83, source: 'cal', confidence: 'medium', time: '2026-12-29T00:00:00.000Z', verified: false, missing: false, limits: 'planning_margin' });
assert.equal(full(M(80, 'tape')).limits, 'reading'); assert.deepEqual([full(M(80, 'lidar', { c: 'high' })).deviceRecognition, clean({ ...firstRoom(), h: 250, sure: { walls: [], h: M(250, 'lidar', { c: 'low' }) } }).sure.h.c], ['high', 'low'], 'the word of the device stays a word, apart from the margin');
assert(soft(M(80, 'guess')) && soft(M(80, 'photo')) && soft(M(80, 'tape', { gone: true })) && !soft(M(80, 'typed')));
const r0 = firstRoom(); assert(list(r0).every(q => q.m.s === 'guess')); assert.equal(wallM({ ...r0, guess: { ...r0.guess, size: false } }, 0).s, 'typed');

/* kept through cleaning, the link and the file; a stale record is dropped */
const T = Math.round(Date.now() / 6e4) * 6e4, room = setSize(firstRoom(), 312, 268); room.h = 247; room.guess = { size: false, height: false, door: false, window: true, photo: true, verified: false };
room.openings[0].w = 83; room.openings[0].h = 204; room.openings[0].sure = { w: M(83, 'depth', { e: 3, t: T }), h: M(204, 'depth', { e: 4.5, t: T, gone: true }) };
room.items = [make('sofa', { x: 150, y: 60, w: 210, d: 92, h: 80, id: 'i1', sure: { w: M(210, 'shop', { e: 1, t: T - 6e4 * 50 }), d: M(92, 'shop', { e: 1 }) } })]; room.sure = { walls: [M(312, 'track', { e: 9.4, t: T }), M(268, 'track', { e: 7, t: T, gone: true }), null, M(268, 'tape', { ok: true, t: T - 6e4 * 1440 })], h: M(247, 'lidar', { e: 2, t: T }) };
const a = clean(room); assert.deepEqual(a.sure.walls[0], { v: 312, e: 9.4, s: 'track', t: T }); assert.equal(a.sure.walls[1].gone, true); assert.equal(a.sure.walls[2], null);
const b = unpack(pack(room)); assert.deepEqual(b.sure, a.sure); assert.deepEqual(b.openings[0].sure, a.openings[0].sure); assert.deepEqual(b.items[0].sure, a.items[0].sure);
const f = unpack(JSON.stringify({ app: 'pithami', room })); assert.deepEqual(f.sure, a.sure);
assert.equal(clean({ ...room, h: 260 }).sure.h, undefined); assert.equal(heightM({ ...a, h: 260 }).s, 'typed'); assert.equal(unpack(pack({ ...room, sure: undefined, openings: [], items: [] })).sure, undefined);
for (const bad of [{ v: 312, e: -1, s: 'tape' }, { v: 312, e: 1, s: 'magic' }, { v: 312, e: NaN, s: 'tape' }, 7, 'x', { v: 312, s: 'tape' }]) assert.equal(clean({ ...room, sure: { walls: [bad] } }).sure, undefined);
{ const look = { ...room, look: { w: '#AABBCC' } }, q = unpack(pack(look)); assert.equal(q.look.w, '#AABBCC'); assert.deepEqual(q.sure, a.sure); const many = { ...look, items: Array.from({ length: 80 }, (_, i) => make('sofa', { ...room.items[0], id: 's' + i })) }; const code = pack(many); assert(code.length < 9000, 'link of ' + code.length); assert.equal(unpack(code).items[79].sure.w.s, 'shop'); }
assert.equal(SOURCES.join(), 'guess,photo,cal,track,depth,lidar,typed,tape,shop'); // part of the link format

/* typing one side leaves the history of the other; confirming makes everything tape */
{ const n = setSize(a, 330, 268), s = noteWalls(a, n); assert.deepEqual(s.walls.map(q => q && q.s), ['typed', 'track', 'typed', 'tape']); n.sure = confirmRoom(n); n.guess = { ...n.guess, verified: true, photo: false, size: false, height: false }; assert(list(n).filter(q => q.what === 'wall' || q.what === 'height').every(q => q.m.s === 'tape' && q.m.ok && q.m.t)); }
assert.equal(openM(a, { ...a.openings[0], confirmed: true }, 'w').s, 'tape'); assert.equal(openM({ guess: {} }, { kind: 'door', w: 80, h: 200 }, 'w').s, 'guess'); assert.equal(openM({ guess: {} }, { kind: 'door', w: 76, h: 200 }, 'w').s, 'typed');
assert.equal(itemM(note(make('sofa', { w: 200, d: 90, h: 80, guess: true }), 'w'), 'w').s, 'typed');

/* a piece in a gap: 200 in a room of 203 ± 4 is not a yes; with a tape it is; 215 is a no even at the kindest reading, 204 is not */
const gap = (wall, item, e, s = 'cal', deep = 300) => { const r = setSize(firstRoom(), wall, 300); r.poly = [[0, 0], [wall, 0], [wall, deep], [0, deep]]; r.openings = []; r.guess = { size: false, height: false }; r.h = 250; r.sure = { walls: [M(wall, s, { e }), M(deep, 'tape'), M(wall, s, { e }), M(deep, 'tape')], h: M(250, 'tape') }; const it = make('sideboard', { w: item, d: 40, h: 80, x: wall / 2, y: 20, id: 'q' }); r.items = [it]; return [r, it]; };
{ const [r, it] = gap(203, 200, 4), H = hardest(spot(r, it)); assert.equal(blocked(r, it).length, 0); assert.equal(H.state, 'tight'); assert.deepEqual([H.axis, H.slack, H.low, H.high], ['across', 3, -1.4, 7.4]); assert.equal(askFor(H).what, 'wall'); }
assert.equal(hardest(spot(...gap(203, 200, 0.3, 'tape'))).state, 'fits'); assert.equal(hardest(spot(...gap(400, 200, 60, 'guess'))).state, 'unsure');
{ const [r, it] = gap(200, 204, 4, 'cal', 60); assert.equal(fitNow(r, it).state, 'no'); assert.notEqual(fitNow(...kindest(r, it, setSize)).state, 'no'); const [q, jt] = gap(200, 215, 4, 'cal', 60); assert.equal(fitNow(...kindest(q, jt, setSize)).state, 'no'); }
/* a piece of 240 in a room of 220, typed: no */
{ const [r, it] = gap(400, 110, 1, 'typed'); r.h = 220; r.sure.h = undefined; r.guess.height = true; it.h = 240; it.sure = { w: M(110, 'tape'), d: M(40, 'tape'), h: M(240, 'tape') }; const u = spot(r, it).find(q => q.axis === 'up'); assert.deepEqual([u.state, u.soft, askFor(u).what], ['unsure', true, 'height'], 'a ceiling that nobody measured makes nothing too tall: it is asked for'); it.h = 215; it.sure.h = M(215, 'tape'); assert.equal(spot(r, it).find(q => q.axis === 'up').state, 'unsure'); }
{ const [r, it] = gap(400, 110, 1, 'typed'); r.h = 220; r.sure.h = undefined; it.h = 240; assert.equal(spot(r, it).find(q => q.axis === 'up').state, 'no'); assert.equal(fitNow(...kindest(r, it, setSize)).state, 'no'); }
/* a ceiling that nobody measured certifies nothing, however low the piece: on the floor it may still fit. A low sofa is not asked about it */
{ const up = (h, H) => { const [r, it] = gap(400, 110, 0.3, 'tape'); it.h = h; it.sure = { w: M(110, 'tape'), d: M(40, 'tape'), h: M(h, 'tape') }; if (!H) { r.h = 270; r.guess.height = true; r.sure.h = undefined; } const L = spot(r, it); return [L.find(q => q.axis === 'up'), hardest(L)]; };
  for (const h of [150, 180, 200, 269]) { const [u, H] = up(h); assert.deepEqual([u.state, u.open, H.axis, askFor(H).what], ['unsure', true, 'up', 'height'], h + ' cm'); assert.notEqual(H.state, 'fits'); }
  { const [u, H] = up(83); assert.equal(u.state, 'unsure'); assert.equal(u.aside, true); assert.notEqual(H.axis, 'up'); assert.equal(H.state, 'fits'); }
  assert.equal(up(180, true)[0].state, 'fits'); }
/* two pieces side by side, both typed: standing flush is no doubt about the room */
{ const [r, it] = gap(400, 200, 0.3, 'tape'); r.items.push(make('sideboard', { w: 100, d: 40, h: 80, x: 350, y: 20, id: 'n' })); assert.equal(hardest(spot(r, it)).state, 'fits'); }

/* the route: a guess anywhere keeps the answer open */
{ const rm = firstRoom(), R = [{ kind: 'door', w: 90, h: 210, set: { w: 1, h: 1 } }, { kind: 'lift', w: 110, d: 140, h: 215, dw: 80, dh: 200, set: {} }], s = [60, 50, 120], t = sure(pass, rm, s.map(v => M(v, 'typed'))); assert.equal(shipment([R[0]], [s], 3, t).state, 'fits'); const q = shipment(R, [s], 3, t); assert.equal(q.state, 'unsure'); assert.equal(q.at, 1); assert.equal(q.continuous, false); assert.equal(doubts(R[1], rm).dw.s, 'guess'); }
/* the door of the room lends its width, its height and its doubt to the way */
{ const rm = clean(room), o = { kind: 'door', room: rm.openings[0].id, w: 83, h: 204, set: {} }; assert.deepEqual([doubts(o, rm).w.s, doubts(o, rm).w.e, doubts(o, rm).h.gone], ['depth', 3, true]); }
assert.equal(measure({ W: 300, D: 300, H: 220, w: 100, d: 50, h: 240, r: 0 }).state, 'no');
console.log('PASS measurements with limits, source, time: kept, shared, exported; uncertain fits are never green');

/* the planner and the way in say the same about a door: one that nobody measured blocks nothing yet */
{
  const { doorSure, M: m } = await import('../site/js/sure.js'), ok = (c, s) => { if (!c) throw new Error('door: ' + s); };
  const tape = v => m(v, 'tape', { ok: true }), piece = { id: 'i', kind: 'sofa', w: 200, d: 95, h: 83, sure: { w: tape(200), d: tape(95), h: tape(83) } }, door = { id: 'd', kind: 'door', wall: 0, at: 10, w: 80, h: 205 }, room = (d, guess = false) => ({ guess: { door: guess }, openings: [d], items: [piece] }), measured = { ...door, confirmed: true, sure: { w: tape(80), h: tape(205) } };
  let r = doorSure(room(door, true), piece, 'd'); ok(r.state === 'unsure' && r.open === 'door' && r.exact === 'no', 'a guessed door is no verdict ' + JSON.stringify(r));
  r = doorSure(room(measured), piece, 'd'); ok(r.state === 'no' && !r.open, 'a measured one is ' + JSON.stringify(r));
  r = doorSure(room({ ...measured, w: 100, sure: { w: tape(100), h: tape(205) } }), piece, 'd'); ok(r.state === 'fits' && !r.open, 'a wide one lets it pass ' + JSON.stringify(r));
  r = doorSure(room({ ...measured, w: 84, sure: { w: tape(84), h: tape(205) } }), { ...piece, guess: true, sure: undefined }, 'd'); ok(r.open === 'piece', 'a piece nobody measured ' + JSON.stringify(r)); console.log('PASS a door that nobody measured is a question, not a refusal');
}

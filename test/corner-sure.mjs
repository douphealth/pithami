/* node test/corner-sure.mjs : how sure the photo is about each corner (public/js/corner-sure.js) */
import assert from 'node:assert/strict';
import { corners, weak, CLEAR, PART } from '../site/js/corner-sure.js';
import { F0, corner } from '../site/js/snap-geo.js';
// a room seen straight on, far enough that all four corners of the wall in front are in a 4:3 picture
const q = [Math.log(F0), 0, -0.02, 0, Math.log(1.2), Math.log(1.2), Math.log(0.8), Math.log(4)], hx = 0.5, hy = 0.375;
for (const [s, up] of [[-1, 1], [1, 1], [1, 0], [-1, 0]]) { const p = corner(q, s, up); assert.ok(p && Math.abs(p[0]) < hx && Math.abs(p[1]) < hy, 'the test room shows its four corners'); }
const all = v => Object.fromEntries(['FB', 'FL', 'FR', 'CB', 'CL', 'CR', 'VL', 'VR'].map(k => [k, v]));
// the photo has not been asked yet
assert.deepEqual(corners(q, null, hx, hy).map(c => c.level), ['wait', 'wait', 'wait', 'wait']);
// every edge is there: four clear corners, nothing to look at first
assert.deepEqual(corners(q, all(0.9), hx, hy).map(c => c.level), ['clear', 'clear', 'clear', 'clear']); assert.deepEqual(weak(corners(q, all(0.9), hx, hy)), []);
// no edge is there: four guesses
assert.deepEqual(corners(q, all(0.05), hx, hy).map(c => c.level), ['guess', 'guess', 'guess', 'guess']);
// two good edges fix a corner although the third is hidden (a sofa in front of the foot of the left wall)
{ const L = corners(q, { ...all(0.9), FL: 0 }, hx, hy); assert.equal(L[3].level, 'clear'); }
// one good edge alone does not: the foot of the wall in front is seen, the left wall's foot and its upright are not → bottom left is a guess, the others stay
{ const L = corners(q, { ...all(0.9), FL: 0.1, VL: 0.1 }, hx, hy); assert.equal(L[3].level, 'guess'); assert.equal(L[2].level, 'clear'); assert.equal(L[0].level, 'clear'); assert.deepEqual(weak(L), [3]); }
// in between
{ const L = corners(q, { ...all(0.9), FL: 0.4, VL: 0.4 }, hx, hy); assert.equal(L[3].level, 'part'); assert.ok(L[3].sure >= PART && L[3].sure < CLEAR); }
// what the person has put in place is theirs, whatever the photo shows; an edge they set counts as seen
assert.equal(corners(q, all(0), hx, hy, [{ k: [1, 0], p: [0.1, -0.1] }])[2].level, 'set');
assert.equal(corners(q, { ...all(0), FB: 0.9 }, hx, hy, [{ e: 'VL', p: [-0.2, 0] }])[3].level, 'clear');
// a wall that leaves the picture: its corners are outside, and are named so
{ const wide = [...q]; wide[4] = Math.log(9); const L = corners(wide, all(0.9), hx, hy); assert.equal(L[0].level, 'out'); assert.equal(L[3].level, 'out'); assert.equal(L[1].level, 'clear'); assert.deepEqual(weak(L), [0, 3]); }
console.log('PASS corner confidence: clear, partly, guessed, outside, set by hand');

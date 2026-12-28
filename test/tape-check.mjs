/* node test/tape-check.mjs : the tape measurements against the photo (site/js/tape-check.js) */
import assert from 'node:assert/strict';
import { check } from '../site/js/tape-check.js';
const side = (id, raw, cm, own = 0.02) => ({ t: 'side', id, raw, cm, own });
// nothing typed, or one length near what the photo read: nothing to ask
assert.deepEqual(check([], 0.28), []);
assert.deepEqual(check([side(0, 367, 400)], 0.28), []);
// 20 % off with a photo that is sure to 5 %: still within the fixed 25 % floor
assert.deepEqual(check([side(0, 400, 480)], 0.05), []);
// a 3.67 m wall typed as 6.00 m: far from the photo
{ const r = check([side(0, 367, 600)], 0.1); assert.equal(r.length, 1); assert.equal(r[0].kind, 'far'); assert.equal(r[0].was, 367); assert.equal(r[0].pct, 63); }
// a very doubtful photo (±28 %) allows more: 1.5 × 28 % = 42 %, so +40 % passes and +63 % does not
assert.deepEqual(check([side(0, 367, 367 * 1.4)], 0.28), []);
assert.equal(check([side(0, 367, 600)], 0.28)[0].kind, 'far');
// two walls that ask for the same scale agree
assert.deepEqual(check([side(0, 367, 400), side(1, 438, 477)], 0.28), []);
// two walls that ask for scales 12 % apart do not; the pair is reported once, not also as 'far'
{ const r = check([side(0, 367, 400), side(1, 438, 535)], 0.28); assert.equal(r.length, 1); assert.equal(r[0].kind, 'apart'); assert.equal(r[0].pct, 12); assert.equal(r[0].a.id, 0); assert.equal(r[0].b.id, 1); }
// vague ends excuse a small difference: 6 % apart with ends that are each 5 % unsure
assert.deepEqual(check([side(0, 367, 400, 0.05), side(1, 438, 506, 0.05)], 0.28), []);
// the height of the person ('eye') is no tape measurement
assert.deepEqual(check([{ t: 'eye', id: 'eye', raw: 100, cm: 300, own: 0.02 }], 0.1), []);
console.log('PASS tape against photo: agreement, slips, contradicting pairs, vague ends');

/* node test/tv-size.mjs : a TV screen of a known size as a measuring reference (site/js/tv-size.js) */
import assert from 'node:assert/strict';
import { SIZES, widthOf, heightOf, sizeOf } from '../site/js/tv-size.js';

// the size the person in the living room gave: a 49 inch screen is 108,5 cm across
assert.ok(Math.abs(widthOf(49) - 108.48) < 0.05, 'width of a 49" screen');
assert.ok(Math.abs(heightOf(49) - 61.02) < 0.05, 'height of a 49" screen');
// width and height really do make the diagonal that is written on the box
for (const d of SIZES) assert.ok(Math.abs(Math.hypot(widthOf(d), heightOf(d)) - d * 2.54) < 0.02, d + '" diagonal');
// the usual sizes are all there, 49 included
assert.ok(SIZES.includes(49) && SIZES.includes(55) && SIZES.includes(65));
// a measured width back to the size on the box
assert.equal(sizeOf(108.5), 49);
assert.equal(sizeOf(139.7), 65);
// a screen nobody recognises still comes out as the nearest real size, never as nothing
assert.equal(sizeOf(1), 32);
console.log('PASS TV screen as a reference: diagonal to width, back to the size on the box');

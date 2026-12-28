/* node test/tv-find.mjs : a TV found in the photo by itself, as a measuring reference (public/js/tv-find.js) */
import assert from 'node:assert/strict';
import { TV, patch, edges, raw } from '../site/js/tv-find.js';

// a photo of 400 × 300 with a lit screen from (120, 80) to (280, 170), a news banner across its lower part and a dark sound bar below it
const w = 400, h = 300, data = new Uint8Array(w * h * 4), W = 200, H = 150, lab = new Uint8Array(W * H);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const on = x >= 120 && x < 280 && y >= 80 && y < 170, bar = x >= 140 && x < 260 && y >= 174 && y < 186, v = on ? (y >= 150 && y < 160 ? 60 : 200 + (x * 7 + y * 3) % 30) : bar ? 20 : 120; data.set([v, v, v, 255], (y * w + x) * 4); }
// the names smear: the shadow to the left and the sound bar are called TV as well
for (let y = 38; y < 95; y++) for (let x = 48; x < 142; x++) lab[y * W + x] = TV;
const pix = { data, w, h }, e = edges(lab, W, H, pix), px = q => [q[0] * w, q[1] * h], close = (q, x, y, what, by = 2.5) => assert.ok(Math.hypot(px(q)[0] - x, px(q)[1] - y) < by, what + ' ' + px(q).map(Math.round));
assert.ok(e, 'the screen is found');
close(e.tl, 120, 80, 'upper left corner'); close(e.tr, 280, 80, 'upper right corner'); close(e.bl, 120, 170, 'lower left corner: not the banner, not the sound bar', 4); close(e.br, 280, 170, 'lower right corner', 4);
assert.ok(e.sure > 0.9, 'a plain rim is sure');
// no TV, no offer; a TV cut by the side of the photo is no ruler
assert.equal(edges(new Uint8Array(W * H), W, H, pix), null);
assert.equal(patch(new Uint8Array(W * H), W, H), null);
const cut = new Uint8Array(W * H); for (let y = 38; y < 95; y++) for (let x = 0; x < 60; x++) cut[y * W + x] = TV; assert.equal(edges(cut, W, H, pix), null, 'cut by the side');
// a wall the nets called TV by mistake has no rim: nothing is offered
const blank = { data: new Uint8Array(w * h * 4).fill(128), w, h }; assert.equal(edges(lab, W, H, blank), null, 'no rim, no screen');

// the height in the room: a screen 60 high, 300 ahead, the lens 100 above the floor; camera axes right, up, ahead and the room with z up
const view = d => ({ R: [1, 0, 0, 0, 0, 1, 0, 1, 0], p: [0, 0, 100], fx: 1, fy: 1, dep: new Float32Array(64 * 64).fill(d), dw: 64, dh: 64, w: 1000, h: 1000 });
const scr = { tl: [0.5 - 50 / 300, 0.4], tr: [0.5 + 50 / 300, 0.4], bl: [0.5 - 50 / 300, 0.6], br: [0.5 + 50 / 300, 0.6] };
const r = raw(view(300), null, scr); assert.ok(r && Math.abs(r.raw - 60) < 0.5, 'a screen 60 high is read as 60: ' + (r && r.raw));
assert.ok(Math.abs(r.a[0] - 0.5) < 1e-9 && Math.abs(r.b[1] - 0.6) < 1e-9, 'the line runs down the middle of the screen');
assert.ok(r.own >= 0.3, 'a screen that hangs on no known wall is as doubtful as any thing');
// a room read one tenth too large shows the screen one tenth too high: that is what its true size puts right
const big = raw(view(330), null, scr); assert.ok(Math.abs(61.02 / big.raw - 61.02 / 66) < 0.01);
// turned away: the right side is farther off and so looks lower, and the height stays the same
const tv2 = { ...view(300) }; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) tv2.dep[y * 64 + x] = 300 + (x / 64 - 0.5) * 120;
const fr = 300 + (0.5 + 50 / 300 - 0.5) * 120, fl = 300 - (50 / 300) * 120, turned = { tl: [scr.tl[0], 0.5 - 30 / fl], bl: [scr.bl[0], 0.5 + 30 / fl], tr: [scr.tr[0], 0.5 - 30 / fr], br: [scr.br[0], 0.5 + 30 / fr] }, t = raw(tv2, null, turned);
assert.ok(t && Math.abs(t.raw - 60) < 2.5, 'a turned screen is as high as before: ' + (t && t.raw));
// sides that do not belong to one screen say nothing
assert.equal(raw(view(300), null, { ...scr, br: [scr.br[0], 0.7] }), null);
assert.equal(raw({ ...view(300), dep: null }, null, scr), null);
console.log('PASS TV found in the photo: corners, height in the room, no offer where there is none');

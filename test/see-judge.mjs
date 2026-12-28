/* What does the app's own judge say about rooms filled from photos?  node see-judge.mjs
   Prints each kind of warning with its centimetres; fails on an overlap or a piece in a wall. */
import { rooms, shotOf, boxes, founds, random } from './see-scene.js'; import { settle } from '../site/js/see-place.js'; import { checkNow } from '../site/js/core.js';
const C = {}, R = rooms(30), rnd = random(77); let n = 0, quiet = 0;
for (let i = 0; i < 200; i++) {
  const room = R[i % R.length], cam = shotOf(room, rnd); if (!cam) continue; const B = boxes(room, cam); if (!B.length) continue; n++;
  const W = checkNow({ ...room, items: settle(founds(B, rnd, 0.03), { ...room, cam, sides: [] }) }).warnings; if (!W.length) quiet++; for (const w of W) { const k = w.kind + (w.red ? ' red' : ''); (C[k] = C[k] || []).push(w.cm); }
}
console.log(n, 'rooms, without a warning', quiet); for (const k in C) console.log(k, C[k].length, C[k].slice(0, 30).join(' '));
const bad = (C['overlap red'] || []).length + (C['outside red'] || []).length; console.log(bad ? 'FAILED: ' + bad + ' overlaps' : 'ok: no overlap, nothing in a wall'); process.exitCode = bad ? 1 : 0;

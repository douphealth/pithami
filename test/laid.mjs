/* node laid2.mjs : the furniture of the second reading comes to lie in the room of the first one, whichever way round the second plan was laid on the paper (laid() in js/cam.js). Plain sums, a moment. */
import { laid } from '../site/js/cam.js'; import { corners } from '../site/js/geom.js';
let bad = 0, n = 0; const ok = (v, s) => { n++; if (!v) { bad++; console.log('  WRONG ' + s); } };
/* an L of 520 × 400 with a bed against the upper wall, a desk against the left one and a lamp in the corner */
const P = [[0, 0], [520, 0], [520, 250], [300, 250], [300, 400], [0, 400]], I = [{ kind: 'bed', x: 400, y: 105, w: 160, d: 200, r: 0 }, { kind: 'desk', x: 35, y: 200, w: 120, d: 60, r: 270 }, { kind: 'lamp', x: 25, y: 375, w: 30, d: 30, r: 0 }], yaw = 0.7, cam = a => ({ R: [0, 0, Math.cos(a), 0, 0, Math.sin(a), 0, 1, 0] });
for (let q = 0; q < 4; q++) for (const k of [1, 1.03]) {
  const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q], on = (x, y) => [(x * c - y * s) * k + 70, (x * s + y * c) * k - 40], z = { poly: P.map(p => on(p[0], p[1])), items: I.map(i => { const p = on(i.x, i.y); return { ...i, x: p[0], y: p[1], r: (i.r + 90 * q) % 360 }; }) };
  const L = laid(z, cam(yaw + q * Math.PI / 2 + 0.04), { poly: P }, cam(yaw)); L.forEach((o, i) => { const e = Math.hypot(o.x - I[i].x, o.y - I[i].y); ok(e < 1.5 && o.r === I[i].r, `turned ${q} × 90, ${k}: ${o.kind} is ${e.toFixed(1)} cm off, r ${o.r} (${I[i].r})`); });
}
/* the app turns things the same way: the back of a thing goes from the top to the right */
for (const r of [0, 90, 180, 270]) { const F = corners({ x: 0, y: 0, w: 100, d: 40, r }), a = r * Math.PI / 180, m = [(F[0][0] + F[1][0]) / 2, (F[0][1] + F[1][1]) / 2]; ok(Math.hypot(m[0] - 20 * Math.sin(a), m[1] + 20 * Math.cos(a)) < 0.5, `the back of a thing turned by ${r} is at ${m.map(Math.round)}`); }
ok(laid({ poly: P, items: I }, null, { poly: P }, null).every((o, i) => o.x === I[i].x && o.y === I[i].y), 'without a camera nothing is turned'); ok(laid({ poly: P }, null, { poly: P }, null).length === 0, 'no things');
console.log(bad ? `${bad} of ${n} WRONG` : `PASS ${n} checks`); process.exitCode = bad ? 1 : 0;

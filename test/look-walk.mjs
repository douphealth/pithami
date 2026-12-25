/* node look-walk.mjs : walking never crosses a wall or a piece; seats, television and screen sizes. Pure maths, no browser. */
import { Ways, seats, inchFor, shopSize, screenOf, atDoor, BODY } from '../site/js/three/walk.js';
import { free, inside, walls, crossing, dist, bounds } from '../site/js/three/base.js';
import * as L from './look-rooms.js'; import * as X from './extras-rooms.js';
let bad = 0; const ok = (c, s) => { console.log((c ? '  ok   ' : '  FAIL ') + s); if (!c) bad++; }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [n, room] of Object.entries({ living: X.living, bedroom: X.bedroom, study: L.study, bath: L.bath, crooked: L.crooked, large: L.large })) {
  const t0 = performance.now(), w = new Ways(room), t1 = performance.now(), b = bounds(room.poly), ws = walls(room.poly); let walks = 0, wrong = 0, none = 0, worst = 0, t = 0, back = 0;
  for (let k = 0; k < 120; k++) {
    let a; do { a = [b[0] + rnd() * (b[2] - b[0]), b[1] + rnd() * (b[3] - b[1])]; } while (!free(room, a[0], a[1], BODY)); const z = [b[0] + rnd() * (b[2] - b[0]), b[1] + rnd() * (b[3] - b[1])], q0 = performance.now(), way = w.to(a, z); const d = performance.now() - q0; t += d; worst = Math.max(worst, d); if (!way.length) { none++; continue; } walks++;
    let p = a; for (const q of way) { const l = dist(p, q), m = Math.ceil(l / 2); for (let i = 0; i <= m; i++) { const x = p[0] + (q[0] - p[0]) * i / (m || 1), y = p[1] + (q[1] - p[1]) * i / (m || 1); if (!free(room, x, y, BODY - 2.5)) wrong++; } if (ws.some(v => crossing(p, q, v.a, v.b))) wrong++; p = q; }
    if (free(room, z[0], z[1], BODY) && dist(p, z) < 1) back++;
  }
  ok(wrong === 0 && walks > 60, `${n}: ${walks} walks, ${none} without a step, never through a wall or a piece; ${back} ended exactly at the wish; grid ${(t1 - t0).toFixed(1)} ms, slowest walk ${worst.toFixed(1)} ms`);
}
/* a room cut in two by a wardrobe: the other half cannot be reached, so the walk ends on this side */
{ const room = { ...X.living, items: [{ id: 'w', kind: 'wardrobe', x: 210, y: 170, r: 90, w: 340, d: 60, h: 220 }] }, w = new Ways(room), way = w.to([60, 170], [380, 170]); const e = way[way.length - 1] || [60, 170]; ok(e[0] < 180 - BODY + 3 && inside(room.poly, e[0], e[1]), 'a room cut in two: the walk stops at the wardrobe (x = ' + e[0].toFixed(0) + ')'); }
/* a room so full that nobody can stand in it */
{ const room = { ...X.living, items: [{ id: 'w', kind: 'bed', x: 210, y: 170, r: 0, w: 410, d: 330, h: 60 }] }; ok(new Ways(room).to([10, 10], [400, 300]).length === 0, 'a room without free floor: no walk at all, no error'); }
{ const s = seats(X.living).find(q => q.id === 'sofa'), tv = screenOf(X.living.items.find(i => i.id === 'tv')); ok(s && s.tv && Math.abs(s.tv.cm - Math.hypot(tv.x - s.x, tv.y - s.y, tv.h - s.h)) < 0.01, 'sofa sees the television from ' + (s.tv.cm / 100).toFixed(2) + ' m, ' + s.tv.inch + ' inch'); ok(s.tv.cm > 240 && s.tv.cm < 300, 'that is the distance on the plan (sofa back at the top wall, television at the lower wall, 3.4 m room)'); const dx = Math.sin(s.yaw), dy = -Math.cos(s.yaw); ok(dy > 0.95 && Math.abs(dx) < 0.3, 'and one looks down the plan, at the television'); }
{ const room = { ...X.living, items: X.living.items.map(i => (i.id === 'tv' ? { ...i, x: 60, y: 60, r: 0 } : i)) }; ok(!seats(room).find(q => q.id === 'sofa').tv, 'a television beside or behind the sofa is not "seen from the sofa"'); }
/* the two rules: 65 inch = 143.9 cm wide. 30 degrees: 143.9 / 2 / tan 15 = 268.5 cm. 40 degrees: 143.9 / 2 / tan 20 = 197.7 cm */
ok(Math.abs(inchFor(268.5, 30) - 65) < 0.15 && Math.abs(inchFor(197.7, 40) - 65) < 0.15, `65 inch at 2.69 m fills 30 degrees (${inchFor(268.5).toFixed(1)}), at 1.98 m 40 degrees (${inchFor(197.7, 40).toFixed(1)})`); ok(shopSize(62) === 65 && shopSize(12) === 24 && shopSize(200) === 98, 'nearest size in shops');
{ const d = atDoor(X.living, X.living.openings[1]); ok(d && Math.cos(d.yaw) > 0.3, 'coming in through the lower wall one looks up the plan'); }
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exitCode = bad ? 1 : 0;

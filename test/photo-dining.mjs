/* Dining rooms of known size, as one photo shows them: how many chairs come out, and how far from their true places.
   fixtures/dining-rooms.json.gz: four rooms drawn by the app's own painter (8, 8, 5 and 10 chairs; one round table), with what the three nets really said about these pictures:
   the finder's frames (several to one chair, frames around two), the names of the dots and the distances. No photo of anybody's home is in it.
   Run: node test/photo-dining.mjs */
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { lift } from '../site/js/things.js'; import { settle } from '../site/js/settle.js';
const rooms = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/dining-rooms.json.gz', import.meta.url)))); let bad = 0, n = 0; const ok = (v, s) => { n++; if (!v) { bad++; console.log('  WRONG ' + s); } }, med = L => L.slice().sort((a, b) => a - b)[L.length >> 1];
const bytes = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
for (const g of rooms) {
  const v = { ...g.v, dep: Float32Array.from(new Uint16Array(bytes(g.v.dep)), q => q / 16), lab: new Uint8Array(bytes(g.v.lab)) }, L = lift([{ v, boxes: g.boxes }], { poly: g.poly, h: g.h });
  const S = settle({ poly: g.poly, h: g.h, openings: [], items: L.map((i, k) => ({ ...i, id: 'g' + k })) }, Object.fromEntries(L.map((i, k) => ['g' + k, i.err?.at || 25]))).room.items; // as js/screens/got.js does it
  /* both plans laid on one another at the lens */ const t = g.true, a = t.yaw * Math.PI / 180, k = Math.atan2(-Math.cos(a), Math.sin(a)) - Math.atan2(v.R[5], v.R[2]), to = i => { const p = i.x - v.p[0], q = i.y - v.p[1]; return [t.eye[0] + p * Math.cos(k) - q * Math.sin(k), t.eye[2] + p * Math.sin(k) + q * Math.cos(k)]; };
  const seats = S.filter(i => /^(chair|office|armchair|stool|bench|pouf)$/.test(i.kind)), P = seats.map(to), want = t.items.filter(i => i[0] === 'chair'), pairs = want.flatMap((c, i) => P.map((p, j) => [Math.hypot(c[1] - p[0], c[2] - p[1]), i, j])).sort((x, y) => x[0] - y[0]), A = new Set(), B = new Set(), off = []; for (const [d, i, j] of pairs) if (!A.has(i) && !B.has(j)) { A.add(i); B.add(j); off.push(d); }
  ok(seats.length === want.length, `${g.name}: ${seats.length} seats, true ${want.length}`); ok(seats.every(i => i.kind === 'chair'), `${g.name}: chairs of one set are all chairs`); ok(med(off) < 20 && Math.max(...off) < 40, `${g.name}: places off by ${off.map(Math.round)}`);
  const T = S.filter(i => /^(dining|round|desk|coffee)$/.test(i.kind)), tb = T[0], [kind, , , , w, d] = t.items[0]; ok(T.length === 1, `${g.name}: ${T.length} tables`); if (!tb) continue; const [x, y] = to(tb);
  ok(tb.kind === kind, `${g.name}: the table is ${tb.kind}, true ${kind}`); ok(Math.abs(Math.max(tb.w, tb.d) - w) < 0.15 * w && Math.abs(Math.min(tb.w, tb.d) - d) < 0.2 * d, `${g.name}: table ${tb.w} × ${tb.d}, true ${w} × ${d}`); ok(Math.hypot(x - t.items[0][1], y - t.items[0][2]) < 25, `${g.name}: table off by ${Math.round(Math.hypot(x - t.items[0][1], y - t.items[0][2]))}`);
  console.log(`${g.name}: ${seats.length} of ${want.length} chairs, places off by ${Math.round(med(off))} cm (worst ${Math.round(Math.max(...off))}), table ${tb.kind} ${Math.round(tb.w)} × ${Math.round(tb.d)} (true ${w} × ${d})`);
}
console.log(`${bad ? 'FAIL' : 'PASS'} photo-dining: ${n - bad} of ${n}`); process.exit(bad ? 1 : 0);

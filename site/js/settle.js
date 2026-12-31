/* A room that was read from pictures stands there in truth, so nothing in it can stand inside something else. Where the reading says so, it is the reading that is wrong:
     settle(room, doubt) → { room, moved, gone }   the same room without such faults; doubt: { id: cm } how far off the place of a thing may be. Plain sums, no page.
   1. a door that seems to run into something opens the other way: on the other side, or outwards
   2. two things that stand in each other: the less sure one gives way, by the shortest way and not much further than its doubt; one that lies for the greater part in a surer one was seen twice, and goes
   Things that may share their floor (a chair under the table, a rug, a lamp over it) are left alone: catalog.js knows them. */
import { blocked, pushIn, flipDoor } from './fit.js';
import { corners, inside, walls } from './geom.js';
import { flat, parts } from './catalog.js';

const FAR = 45, area = i => i.w * i.d, sure = i => i.sure ?? 0.5;
/* how much of a's floor lies in b */
export function shared(a, b) { let n = 0, k = 0; const A = corners(a), B = parts(b).map(corners); for (let i = 0.5; i < 8; i++) for (let j = 0.5; j < 8; j++) { const u = i / 8, v = j / 8, x = A[0][0] + (A[1][0] - A[0][0]) * u + (A[3][0] - A[0][0]) * v, y = A[0][1] + (A[1][1] - A[0][1]) * u + (A[3][1] - A[0][1]) * v; n++; if (B.some(Q => inside(Q, x, y))) k++; } return k / n; }
const pair = (room, it) => { let m = null; for (const q of blocked(room, it)) if (q.with !== 'ceiling' && q.with !== 'wall' && q.with !== 'door' && (!m || q.cm > m.cm)) m = q; return m; };
const sum = (room, it) => blocked(room, it).reduce((s, q) => s + (q.with === 'door' ? 0.3 : 1) * q.cm, 0);

export function settle(room0, doubt = {}) {
  let room = { ...room0, items: room0.items.map(i => ({ ...i })), openings: room0.openings.map(o => ({ ...o })) }; const gone = [], start = new Map(room.items.map(i => [i.id, [i.x, i.y]]));
  /* something tall right before a door: one of the two is not there. A door is wanted more: nobody walls up the way in */
  const W0 = walls(room.poly); for (const o of room.openings.slice()) if (o.kind !== 'window') { const w = W0[o.wall]; if (!w) continue; for (const i of room.items) { if (flat(i) || (i.up || 0) > 60 || (i.up || 0) + i.h < 120) continue; const c = corners(i), S = c.map(p => (p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1]), N = c.map(p => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]); if (Math.min(...N) > 25 || Math.max(...N) < 0) continue; const l = Math.min(Math.max(...S), o.at + o.w) - Math.max(Math.min(...S), o.at); if (l < 0.5 * o.w) continue;
    if (sure(i) > 0.6) room.openings = room.openings.filter(q => q !== o); else { room.items = room.items.filter(q => q !== i); gone.push(i.id); } break; } }
  /* what was seen twice */
  for (let again = true; again;) { again = false; for (const a of room.items) { if (flat(a)) continue; const q = pair(room, a); if (!q) continue; const b = room.items.find(i => i.id === q.with), s = Math.max(shared(a, b), shared(b, a)); if (s < (a.kind === 'chair' && b.kind === 'chair' ? 0.68 : 0.5)) continue;
    /* a small thing that lies whole in a large one is the doubtful one, else the less sure */ const small = area(a) < area(b) ? a : b, big = small === a ? b : a, out = sure(small) > sure(big) + 0.25 && area(small) > 0.5 * area(big) ? big : small; room.items = room.items.filter(i => i !== out); gone.push(out.id); again = true; break; } }
  /* what stands in each other's way: the pair with the deepest fault first */
  for (let k = 0; k < 64; k++) {
    let W = null; for (const a of room.items) { if (flat(a)) continue; const q = pair(room, a); if (q && q.cm > 0.5 && (!W || q.cm > W.cm)) W = { a, b: room.items.find(i => i.id === q.with), cm: q.cm }; } if (!W) break;
    const lim = i => Math.max(12, Math.min(FAR, doubt[i.id] ?? 25)), way = i => { // the shortest step that frees it, or as good as it gets
      const was = [i.x, i.y], from = start.get(i.id), now = sum(room, i); let best = null; for (let r = 2; r <= lim(i) + 0.1; r += r < 12 ? 2 : 4) { for (let n = 0; n < 16; n++) { const t = n * Math.PI / 8 + i.r * Math.PI / 180; i.x = was[0] + r * Math.cos(t); i.y = was[1] + r * Math.sin(t); if (!pushIn(room, i) || Math.hypot(i.x - from[0], i.y - from[1]) > lim(i) * 1.3) continue; const v = sum(room, i); if (v < now - 0.5 && (!best || v + r * 0.15 < best.v)) best = { v: v + r * 0.15, left: v, x: i.x, y: i.y }; } if (best && best.left < 0.5) break; } i.x = was[0]; i.y = was[1]; return best; };
    const A = way(W.a), B = way(W.b), rate = (m, i) => m ? m.v + 4 * sure(i) + Math.min(4, area(i) / 8000) : 1e9, first = rate(A, W.a) <= rate(B, W.b) ? [A, W.a] : [B, W.b];
    if (first[0]) { first[1].x = first[0].x; first[1].y = first[0].y; if (first[0].left < W.cm - 0.5) continue; } /* a few centimetres that no step takes away: less than the sizes themselves are in doubt, so the less sure one is made that much smaller */ const chairs = W.a.kind === 'chair' && W.b.kind === 'chair'; if (W.cm < (chairs ? 16 : 9)) { const i = sure(W.a) < sure(W.b) ? W.a : W.b, was = [i.w, i.d], by = 2 * W.cm + 1, minF = chairs ? 0.72 : 0.75; let done = false; for (const [w, d] of [[by, 0], [0, by], [by, by]]) { i.w = was[0] - w; i.d = was[1] - d; const q = pair(room, i); if (i.w > minF * was[0] && i.d > minF * was[1] && (!chairs || i.w >= 35 && i.d >= 35) && !(q && q.cm > 0.5)) { done = true; break; } } if (done) continue; i.w = was[0]; i.d = was[1]; }
    const out = sure(W.a) * Math.sqrt(area(W.a)) < sure(W.b) * Math.sqrt(area(W.b)) ? W.a : W.b; room.items = room.items.filter(i => i !== out); gone.push(out.id); // it cannot stand there
  }
  /* the doors last: nobody has seen which way they open */
  for (const o of room.openings.filter(o => o.kind === 'door' || o.kind === 'balcony')) {
    const cost = r => r.items.reduce((s, i) => s + blocked(r, i).filter(q => q.with === 'door' && q.door === o.id).reduce((m, q) => Math.max(m, q.cm), 0), 0) + (r.openings.find(q => q.id === o.id).swing === 'out' ? 4 : 0); let r = room, best = room, v = cost(room); if (v < 0.5) continue;
    for (let k = 0; k < 3; k++) { r = flipDoor(r, o.id); const c = cost(r); if (c < v - 0.5) { v = c; best = r; } } if (best !== room) room = { ...best, guess: room.guess };
  }
  return { room, gone, moved: room.items.filter(i => { const p = start.get(i.id); return Math.hypot(i.x - p[0], i.y - p[1]) > 0.5; }).map(i => i.id) };
}

/* Which corners go along when a wall is pulled in or out. No DOM; does not change what it gets.
     pushWall(poly, i, k)  the outline with wall i moved k cm into the room (less than 0: outwards)
     isBend(poly, i)       is this wall only a small piece of a round corner
   Its own two corners slide along the walls beside it, so the angles of the room stay. A round corner next to it goes along as a whole and keeps its shape. */
import { walls } from './geom.js';
const SHORT = 60, straight = (a, b) => a.t[0] * b.t[0] + a.t[1] * b.t[1];
export function isBend(poly, i) { const W = walls(poly), n = W.length, w = W[i]; return !!w && w.len < SHORT && straight(w, W[(i + 1) % n]) > 0.8 && straight(w, W[(i + n - 1) % n]) > 0.8; }
export function pushWall(poly, i, k) {
  const W = walls(poly), n = W.length, w = W[i], P = poly.map(p => p.slice()), r = v => Math.round(v * 100) / 100; if (!w) return P;
  for (const s of [-1, 1]) { // the side before the wall, the side after it
    const go = [s < 0 ? i : (i + 1) % n]; let j = (i + s + n) % n, last = w; for (let c = 0; c < n - 3; c++) { const q = W[j]; if (q.len >= SHORT || straight(q, last) < 0.6) break; go.push(s < 0 ? j : (j + 1) % n); last = q; j = (j + s + n) % n; }
    const d = W[j].t, c = d[0] * w.n[0] + d[1] * w.n[1], v = Math.abs(c) > 0.3 ? [d[0] * k / c, d[1] * k / c] : [w.n[0] * k, w.n[1] * k]; for (const q of go) { P[q][0] = r(poly[q][0] + v[0]); P[q][1] = r(poly[q][1] + v[1]); }
  } return P;
}

/* Centimetres. Use the same projected rectangle for a diagonal footprint and a door.
   Each projection restricts [0, π/2] to at most two closed intervals. */
import { upOf } from './catalog.js';
const half = Math.PI / 2;
export function rectIn(p, q, W, H) {
  if (![p, q, W, H].every(v => Number.isFinite(v) && v > 0)) return -1;
  if (p <= W && q <= H) return 0;
  if (q <= W && p <= H) return half;
  const diagonal = Math.hypot(p, q);
  function arcs(at, limit) {
    if (diagonal <= limit) return [[0, half]];
    const gap = Math.acos(limit / diagonal);
    return [[0, at - gap], [at + gap, half]].filter(([a,b]) => a <= b);
  }
  let best = -1, widest = -1;
  for (const x of arcs(Math.atan2(q,p), W)) for (const y of arcs(Math.atan2(p,q), H)) {
    const a = Math.max(x[0], y[0]), b = Math.min(x[1], y[1]);
    if (b + 1e-12 >= a && b - a > widest) { widest = b - a; best = (a + b) / 2; }
  }
  return best;
}
/* Does anybody know how high this ceiling is? A usual height, or one from a photo without a known length, is a guess: nothing is too tall for it.
   The same reading as heightM in sure.js, which builds on this file. */
export function roofKnown(room) {
  const g = room.guess || {}, q = room.sure?.h;
  if (g.draft) return false;
  if (g.verified && !g.illustrative) return true;
  if (q && typeof q === 'object' && Number.isFinite(q.v) && Math.abs(q.v - room.h) <= 0.6) return !q.gone && q.s !== 'guess' && q.s !== 'photo';
  return g.height === false;
}
/* No room of this app has a lower ceiling than this (the limits of size.js and share-code.js). */
export const LOWEST = 150;
/* state: fits | tight | no. Without a measured ceiling always 'unsure': a usual 270 cm proves nothing, neither a yes nor a no.
   low: the piece would stand under any ceiling the app accepts, so the open ceiling does not stop the answer about the floor. It is still told as not checked. */
export function headroom(room, it) {
  const top = (it.h || 0) + upOf(it);
  const gap = room.h - top;
  // A planning allowance, not a claim about a particular installation method.
  const buffer = 3 + (room.guess?.height === false && !it.guess ? 0 : 2);
  const known = roofKnown(room);
  return { top, gap, buffer, known, low: top + buffer <= LOWEST, state: !known ? 'unsure' : gap >= buffer ? 'fits' : gap < -1e-7 ? 'no' : 'tight' };
}
export function doorCheck(o, dims, buffer = 3) {
  const [a,b] = [...dims].sort((a,b) => a - b);
  // Passing the smallest face first dominates both larger faces for a straight opening.
  const at = m => rectIn(a + 2*m, b + 2*m, o.w, o.h);
  const angle = at(0);
  return { have: o.w, height: o.h, need: a, angle, ok: angle >= 0,
    state: angle < 0 ? 'no' : at(buffer) < 0 ? 'tight' : 'fits' };
}

/* How well the photo itself shows each corner of the wall in front, so that the person looks first at the ones the app only guessed.
   A corner is where edges meet: two edges that the photo shows fix it, one alone does not. So a corner is as sure as the second best of the
   (up to three) edges that run into it. sup = { edge id: the part of that edge, 0 to 1, where the photo has an edge of its own } (snap-worker.js, pull).
   Nothing here measures anything; it only says where a hand is needed. */
import { edges, corner, turn } from './snap-geo.js';
export const CLEAR = 0.6, PART = 0.3;
/* the order of the four boxes on the page: top left, top right, bottom right, bottom left; [side, up] */
export const ORDER = [[-1, 1], [1, 1], [1, 0], [-1, 0]];
const into = (s, up) => [(up ? 'C' : 'F') + 'B', (up ? 'C' : 'F') + (s < 0 ? 'L' : 'R'), 'V' + (s < 0 ? 'L' : 'R')];
/** → four of { level: 'set' | 'clear' | 'part' | 'guess' | 'out' | 'wait', sure: 0 to 1 or null }
    set: the person put it there; out: not in the picture; wait: the photo has not been asked yet (sup is null) */
export function corners(q, sup, hx, hy, pins = []) {
  const T = turn(q), seen = new Set(edges(q, hx, hy).map(e => e.id)), held = new Set(pins.filter(p => p.e).map(p => p.e));
  return ORDER.map(([s, up]) => {
    if (pins.some(p => p.k && p.k[0] === s && p.k[1] === up)) return { level: 'set', sure: 1 };
    const p = corner(q, s, up, T); if (!p || !(Math.abs(p[0]) <= hx && Math.abs(p[1]) <= hy)) return { level: 'out', sure: 0 };
    if (!sup) return { level: 'wait', sure: null };
    const v = into(s, up).filter(k => seen.has(k)).map(k => held.has(k) ? 1 : sup[k] || 0).sort((a, b) => b - a), sure = v.length > 1 ? v[1] : 0;
    return { level: sure >= CLEAR ? 'clear' : sure >= PART ? 'part' : 'guess', sure };
  });
}
/* the corners that want a look first, as their numbers 0 to 3 */
export const weak = L => L.map((c, i) => c.level === 'guess' || c.level === 'out' || c.level === 'part' ? i : -1).filter(i => i >= 0);
export default { corners, weak };

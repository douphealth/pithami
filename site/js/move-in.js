/* Can a piece be carried, standing, from a door of the room to where it is planned to stand? A coarse walk over places 8 cm apart and turns of 15 degrees, in the worker.
     reach(room, item) → true: a way was found; false: none was found; null: the question does not apply (no real door, or it does not come through a door standing)
   Finding none is no proof that there is none: it may go on its side, or before the other furniture. Finding one says nothing about the door itself, that is js/path.js. */
import { walls, bounds, overlap, outside, facing, onWall } from './geom.js';
import { parts, flat, mayShare } from './catalog.js';

const STEP = 8, TURNS = 12;
export function reach(room, item) {
  const doors = room.openings.filter(o => (o.kind === 'door' || o.kind === 'opening') && Math.min(item.w, item.d) <= o.w); if (!doors.length || room.guess?.door) return null;
  const ws = walls(room.poly), b = bounds(room.poly), nx = Math.ceil((b[2] - b[0]) / STEP) + 1, ny = Math.ceil((b[3] - b[1]) / STEP) + 1, solid = room.items.filter(i => i.id !== item.id && !flat(i) && !mayShare(item, i)).flatMap(parts), low = item.w === item.d ? 6 : TURNS;
  const free = (x, y, r, loose = 1.5) => { const q = { x, y, w: item.w, d: item.d, r }; if (outside(room.poly, ws, q) > loose) return false; for (const s of solid) if (overlap(q, s) > loose) return false; return true; };
  const seen = new Uint8Array(nx * ny * low), at = (i, j, k) => (j * nx + i) * low + k, Q = [], put = (i, j, k) => { k = (k + low) % low; if (i < 0 || j < 0 || i >= nx || j >= ny) return; const n = at(i, j, k); if (seen[n]) return; seen[n] = 1; if (free(b[0] + i * STEP, b[1] + j * STEP, k * 15)) { seen[n] = 2; Q.push([i, j, k]); } };
  /* just inside a door, its narrow side first, as it comes out of the opening */
  for (const o of doors) { const w = ws[o.wall]; if (!w) continue; for (const [deep, wide, turn] of [[item.d, item.w, 0], [item.w, item.d, 90]]) { if (wide > o.w) continue; for (let s = -1; s <= 1; s++) { const slack = (o.w - wide) / 2, c = onWall(w, o.at + o.w / 2 + s * slack, deep / 2 + 1), k = Math.round((((facing(w.n) + turn) % 180) + 180) % 180 / 15) % low; for (const di of [0, 1]) for (const dj of [0, 1]) put(Math.floor((c[0] - b[0]) / STEP) + di, Math.floor((c[1] - b[1]) / STEP) + dj, k); } } }
  if (!Q.length) return null; const gx = (item.x - b[0]) / STEP, gy = (item.y - b[1]) / STEP, gk = Math.round((((item.r % 180) + 180) % 180) / 15) % low;
  for (let n = 0; n < Q.length; n++) { const [i, j, k] = Q[n], dk = Math.min((k - gk + low) % low, (gk - k + low) % low); if (Math.abs(i - gx) <= 1.01 && Math.abs(j - gy) <= 1.01 && dk <= 1) return true; put(i + 1, j, k); put(i - 1, j, k); put(i, j + 1, k); put(i, j - 1, k); put(i, j, k + 1); put(i, j, k - 1); }
  return false;
}

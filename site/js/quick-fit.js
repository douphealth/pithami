/* A trial is separate from the room store. All dimensions in cm, to the nearest mm,
   like the share format. Only an explicit handoff creates a planner room. */
import { firstRoom, make, KINDS } from './fit.js';
import { rectIn } from './clearance.js';

export const choices = ['sofa', 'bed', 'desk', 'wardrobe'];
export const limits = { W: [100, 1500], D: [100, 1500], H: [150, 900], w: [10, 600], d: [10, 600], h: [1, 600] };
export const units = { cm: 1, m: 100, in: 2.54 };
const mm = n => Math.round(n * 10) / 10;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export function readLength(text, key, unit) {
  const value = String(text).trim().replace(',', '.');
  if (!value && (key === 'H' || key === 'h')) return null;
  if (!/^\d*\.?\d+$/.test(value) || !Object.hasOwn(units, unit)) return NaN;
  const cm = mm(Number(value) * units[unit]);
  const [min, max] = limits[key];
  return cm >= min && cm <= max ? cm : NaN;
}

export function preset(kind = 'sofa', room = { W: 320, D: 260, H: null, entered: false }) {
  const k = KINDS[kind];
  return { W: room.W, D: room.D, H: room.H, entered: room.entered,
    kind, w: k.w[2], d: k.d[2], h: null, custom: false, r: 0, x: room.W / 2, y: room.D / 2 };
}

export function measure(p) {
  const [w, d] = p.r % 180 ? [p.d, p.w] : [p.w, p.d];
  const across = mm(p.W - w), depth = mm(p.D - d);
  const height = p.H == null || p.h == null ? null : mm(p.H - p.h);
  const floor = across >= 0 && depth >= 0;
  const clearsCeiling = height == null || height >= 0;
  const rotate = !floor && clearsCeiling && d <= p.W && w <= p.D;
  const diagonal = !floor && clearsCeiling && !rotate && rectIn(w, d, p.W, p.D) >= 0;
  // 3 cm TOTAL is a caution flag, never a walking or installation allowance.
  const state = !floor || !clearsCeiling ? 'no' :
    Math.min(across, depth, height ?? Infinity) < 3 ? 'tight' : 'fits';
  return { w, d, across, depth, height, rotate, diagonal, state };
}

// Snap the outside edge (including odd widths), preserve exact center and wall stops.
function axis(pos, size, item, grid) {
  const free = size - item;
  if (free <= 0) return size / 2;
  const start = clamp(pos - item / 2, 0, free);
  if (!grid) return item / 2 + mm(start);
  const stops = [0, free / 2, free].sort((a,b) => Math.abs(a-start) - Math.abs(b-start));
  return item / 2 + (Math.abs(stops[0] - start) <= Math.min(4, free / 5)
    ? stops[0] : clamp(Math.round(start / 5) * 5, 0, free));
}

export function place(p, x = p.W / 2, y = p.D / 2, grid = true) {
  const { w, d } = measure(p);
  return { ...p, x: axis(x, p.W, w, grid), y: axis(y, p.D, d, grid) };
}

export function asRoom(p) {
  const r = firstRoom(p.W, p.D);
  r.type = ({ bed: 'bedroom', desk: 'office', wardrobe: 'bedroom' })[p.kind] || 'living';
  r.openings = []; // A fictional door would invalidate the first check.
  r.guess.size = !p.entered;
  r.guess.height = p.H == null;
  if (p.H != null) r.h = p.H;
  const it = make(p.kind, { x: p.x, y: p.y, w: p.w, d: p.d, r: p.r, guess: !p.custom || p.h == null });
  if (p.h != null) it.h = p.h;
  r.items = [it];
  return r;
}

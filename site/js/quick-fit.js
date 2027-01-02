/* A trial is separate from the room store. All dimensions in cm, to the nearest mm,
   like the share format. Only an explicit handoff creates a planner room. */
import { firstRoom, make, KINDS } from './fit.js';
import { rectIn } from './clearance.js';
import { M } from './sure.js';

export const choices = ['sofa', 'bed', 'desk', 'wardrobe'];
export const limits = { W: [100, 1500], D: [100, 1500], H: [150, 900], w: [10, 600], d: [10, 600], h: [1, 600] };
export const units = { cm: 1, m: 100, in: 2.54 };
const mm = n => Math.round(n * 10) / 10;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function extent(w, d, r) {
  const a = ((r % 360) + 360) % 360;
  if (a === 0 || a === 180) return [w, d];
  if (a === 90 || a === 270) return [d, w];
  const rad = a * Math.PI / 180, c = Math.abs(Math.cos(rad)), s = Math.abs(Math.sin(rad));
  return [w * c + d * s, w * s + d * c];
}

function diagonalAngle(w, d, W, D) {
  const rad = rectIn(w, d, W, D);
  if (rad < 0) return -1;
  const exact = rad * 180 / Math.PI;
  const rounded = Math.round(exact * 1000) / 1000;
  const [rw, rd] = extent(w, d, rounded);
  return rw <= W + 1e-6 && rd <= D + 1e-6 ? rounded : exact;
}

export function readLength(text, key, unit) {
  const value = String(text).trim().replace(',', '.');
  if (!value && (key === 'H' || key === 'h')) return null;
  if (!/^\d*\.?\d+$/.test(value) || !Object.hasOwn(units, unit)) return NaN;
  const cm = mm(Number(value) * units[unit]);
  const [min, max] = limits[key];
  return cm >= min && cm <= max ? cm : NaN;
}

/* What a person means in a box of centimetres or metres: 4,20 is metres also where centimetres are asked, 420 is centimetres
   also where metres are asked. Only taken where the chosen unit is impossible for this length; anything else stays an error.
   A number that is possible in the chosen unit is never turned into another one: see otherReading. */
const SUFFIX = [[/\s*(?:mm|χιλ\.?)$/i, 'mm'], [/\s*(?:cm|εκ\.?)$/i, 'cm'], [/\s*(?:m|μ\.?)$/i, 'm'], [/\s*(?:in|″|")$/i, 'in']];
export function understand(text, key, unit) {
  let s = String(text).trim(), said = null;
  for (const [r, u] of SUFFIX) if (r.test(s)) { s = s.replace(r, ''); said = u; break; }
  if (said === 'mm') return /^\d+(?:[.,]\d+)?$/.test(s) ? readLength(String(Number(s.replace(',', '.')) / 10), key, 'cm') : NaN;
  if (said) return readLength(s, key, said);
  const v = readLength(s, key, unit);
  // 2,05: nobody measures in hundredths of a centimetre, so this one can only be metres
  if (unit === 'cm' && (Number.isNaN(v) || key === 'h' && v !== null && v <= 6 && /[.,]\d\d/.test(s))) return readLength(s, key, 'm');
  return unit === 'm' && Number.isNaN(v) ? readLength(s, key, 'cm') : v;
}
/* A piece "2,1" or "5" cm high is possible, and hardly ever meant: the same number as metres, in cm, to ask about. Otherwise null. */
export function otherReading(text, key, unit) {
  if (unit !== 'cm' || key !== 'h' || SUFFIX.some(([r]) => r.test(String(text).trim()))) return null;
  const v = readLength(text, key, 'cm'); if (v === null || !(v <= 6) || /[.,]\d\d/.test(text)) return null;
  const m = readLength(text, key, 'm'); return Number.isNaN(m) ? null : m;
}
/* "218 x 88 x 88 cm", copied from the page of a shop: width, depth and, if it is there, height. Otherwise null. */
export function readDims(text, unit) {
  const all = String(text).trim().replace(/\s+/g, ' '), tail = SUFFIX.find(([r]) => r.test(all)), L = all.split(/\s*[x×χ*✕]\s*/i);
  if (L.length < 2 || L.length > 3) return null;
  // three numbers of one page have one unit: if one of them can only be metres, all of them are
  if (!tail && unit === 'cm' && !L.some(s => SUFFIX.some(([r]) => r.test(s)))) for (const u of ['cm', 'm']) { const all = L.map((s, i) => readLength(s, 'wdh'[i], u)); if (!all.some(v => v === null || Number.isNaN(v))) return all; }
  const last = tail ? all.match(tail[0])[0].trim() : '';
  const out = L.map((s, i) => understand(last && !SUFFIX.some(([r]) => r.test(s)) ? s + ' ' + last : s, 'wdh'[i], unit));
  return out.some(v => v === null || Number.isNaN(v)) ? null : out;
}

export function preset(kind = 'sofa', room = { W: 320, D: 260, H: null, entered: false }) {
  const k = KINDS[kind];
  return { W: room.W, D: room.D, H: room.H, entered: room.entered,
    kind, w: k.w[2], d: k.d[2], h: null, custom: false, r: 0, x: room.W / 2, y: room.D / 2 };
}

export function measure(p) {
  const [rawW, rawD] = extent(p.w, p.d, p.r);
  const w = mm(rawW), d = mm(rawD);
  const across = mm(p.W - rawW), depth = mm(p.D - rawD);
  const height = p.H == null || p.h == null ? null : mm(p.H - p.h);
  const floor = p.W - rawW >= -1e-6 && p.D - rawD >= -1e-6;
  const clearsCeiling = height == null || height >= 0;
  const fits0 = p.w <= p.W + 1e-6 && p.d <= p.D + 1e-6;
  const fits90 = p.d <= p.W + 1e-6 && p.w <= p.D + 1e-6;
  const rotate = !floor && clearsCeiling && (fits0 || fits90);
  const diagDeg = clearsCeiling && !fits0 && !fits90 ? diagonalAngle(p.w, p.d, p.W, p.D) : -1;
  const diagonal = !floor && clearsCeiling && !rotate && diagDeg >= 0;
  const onlyDiagonal = floor && clearsCeiling && !fits0 && !fits90;
  let pose = null;
  if (clearsCeiling) {
    if (floor) pose = { x: p.x, y: p.y, r: p.r, mode: onlyDiagonal ? 'diagonal' : 'aligned' };
    else if (fits0) pose = { x: p.W / 2, y: p.D / 2, r: 0, mode: 'aligned' };
    else if (fits90) pose = { x: p.W / 2, y: p.D / 2, r: 90, mode: 'rotated' };
    else if (diagDeg >= 0) pose = { x: p.W / 2, y: p.D / 2, r: diagDeg, mode: 'diagonal' };
  }
  // 3 cm TOTAL is a caution flag, never a walking or installation allowance.
  const state = !floor || !clearsCeiling ? 'no' :
    Math.min(across, depth, height ?? Infinity) < 3 ? 'tight' : 'fits';
  return { w, d, across, depth, height, floor, clearsCeiling, rotate, diagonal, onlyDiagonal, pose, state };
}

// Snap the outside edge (including odd widths), preserve exact center and wall stops.
function axis(pos, size, item, grid) {
  const free = size - item;
  if (free <= 0) return size / 2;
  const start = clamp(pos - item / 2, 0, free);
  if (Math.abs(start - free / 2) < 1e-6) return size / 2;
  if (!grid) return item / 2 + mm(start);
  const stops = [0, free / 2, free].sort((a,b) => Math.abs(a-start) - Math.abs(b-start));
  return item / 2 + (Math.abs(stops[0] - start) <= Math.min(4, free / 5)
    ? stops[0] : clamp(Math.round(start / 5) * 5, 0, free));
}

export function place(p, x = p.W / 2, y = p.D / 2, grid = true) {
  const [w, d] = extent(p.w, p.d, p.r);
  return { ...p, x: axis(x, p.W, w, grid), y: axis(y, p.D, d, grid) };
}

export function adoptPose(p, x = p.W / 2, y = p.D / 2, grid = true) {
  const m = measure(p);
  if (m.floor) return place(p, x, y, grid);
  if (m.diagonal && m.pose) return { ...place({ ...p, r: m.pose.r }, m.pose.x, m.pose.y, false), autoAngle: true };
  return place(p, x, y, grid);
}

export function asRoom(p) {
  const m = measure(p);
  const use = !m.floor && m.diagonal && m.pose ? { ...p, x: m.pose.x, y: m.pose.y, r: m.pose.r } : p;
  const r = firstRoom(use.W, use.D);
  r.type = ({ bed: 'bedroom', desk: 'office', wardrobe: 'bedroom' })[use.kind] || 'living';
  r.openings = []; // A fictional door would invalidate the first check.
  r.guess.size = !use.entered;
  r.guess.height = use.H == null;
  if (use.H != null) r.h = use.H;
  if (use.entered || use.H != null) {
    const t0 = Date.now();
    r.sure = {
      ...(use.entered ? { walls: [use.W, use.D, use.W, use.D].map(v => M(v, 'typed', { t: t0 })) } : {}),
      ...(use.H != null ? { h: M(use.H, 'typed', { t: t0 }) } : {})
    };
  }
  const it = make(use.kind, { x: use.x, y: use.y, w: use.w, d: use.d, r: use.r, guess: !use.custom || use.h == null });
  if (use.h != null) it.h = use.h;
  if (use.custom || use.h != null) {
    const t0 = Date.now();
    it.sure = {
      ...(use.custom ? { w: M(it.w, 'typed', { t: t0 }), d: M(it.d, 'typed', { t: t0 }) } : {}),
      ...(use.h != null ? { h: M(it.h, 'typed', { t: t0 }) } : {})
    };
  }
  r.items = [it];
  return r;
}

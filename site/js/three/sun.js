/* Where the sun stands, and what it reaches in the room. Pure sums, no drawing, no question to the phone.
   Sun: the usual formulas of the American weather service NOAA (good to about a minute), tested in test/look-sun.mjs.
   Plan: x to the right, y down the page. a = compass direction (0 north, 90 east) of "up the page". In 3D: X = x, Y = height, Z = y. */
import { RAD, clamp, walls, isWindow, parts, toWorld, crossing, inside, FLAT, roleOf, upOf, topOf, bounds } from './base.js';
import { screenOf } from './walk.js';

/* regions in plain words: how far north, how far east, hours before Greenwich in winter. All follow the European summer time. */
export const PLACES = { gr: [38, 23.7, 2], it: [42.5, 12.5, 1], es: [40, -3.7, 1], mid: [50, 11, 1], uk: [52.5, -1.8, 0], no: [60, 16, 1] };
const DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
export const dayOf = (month, date = 21) => DAYS[month] + date; // month 0 to 11
/* the last Sunday of March and of October fall after the 21st in most years; so on the 21st: April to October */
export const summer = month => (month >= 3 && month <= 9 ? 1 : 0);

const year = day => { const g = 2 * Math.PI / 365 * (day - 1); return { dec: 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g), eq: 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)) }; };
/* lat in degrees, day 1 to 365, hour by the sun (12 = the sun is highest). → { alt, az } in degrees, az from north over east */
export function sunAt(lat, day, hour) {
  const { dec } = year(day), f = clamp(lat, -89.9, 89.9) * RAD, w = (hour - 12) * 15 * RAD, s = Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(w);
  return { alt: Math.asin(clamp(s, -1, 1)) / RAD, az: (Math.atan2(Math.sin(w), Math.cos(w) * Math.sin(f) - Math.tan(dec) * Math.cos(f)) / RAD + 540) % 360 };
}
/* what must be added to the hour by the sun to get the hour on the clock. A typed latitude has no clock: there noon is 12. */
export function shift(where, month) { const p = PLACES[where]; return p ? p[2] + summer(month) - p[1] / 15 - year(dayOf(month)).eq / 60 : 0; }
export const latOf = where => (PLACES[where] ? PLACES[where][0] : clamp(+where || 0, -66, 71));
/* sunrise and sunset by the clock, or { up: true } / { up: false } when the sun does not set or does not rise */
export function riseSet(where, month) {
  const lat = latOf(where), { dec } = year(dayOf(month)), f = lat * RAD, c = (Math.sin(-0.833 * RAD) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec)), d = shift(where, month);
  if (c <= -1) return { up: true, rise: d, set: 24 + d, noon: 12 + d }; if (c >= 1) return { up: false, noon: 12 + d }; const h = Math.acos(c) / RAD / 15; return { rise: 12 - h + d, set: 12 + h + d, noon: 12 + d };
}
export const sunNow = (where, month, clock) => sunAt(latOf(where), dayOf(month), clock - shift(where, month));

/* ---- the room ---- */
/* the direction towards the sun in the room's own axes; a = compass direction of "up the page" */
export function towards(sun, a) { const t = (sun.az - a) * RAD, c = Math.cos(sun.alt * RAD); return [Math.sin(t) * c, Math.sin(sun.alt * RAD), -Math.cos(t) * c]; }
/* the compass direction a window looks to */
export const looks = (w, a) => (Math.atan2(-w.n[0], w.n[1]) / RAD + a + 720) % 360;
/* the window that counts when the person says when the sun comes in: the largest */
export const mainWindow = room => (room.openings || []).filter(isWindow).sort((p, q) => q.w * q.h - p.w * p.h)[0] || null;
/* "sun in the morning, at noon, in the evening": how the page then lies. South of the equator the noon sun stands in the north. */
export function turnFor(room, when, lat = 45) { const o = mainWindow(room); if (!o) return 0; const w = walls(room.poly)[o.wall], want = { morning: 90, noon: lat < 0 ? 0 : 180, evening: 270 }[when]; return (want - looks(w, 0) + 720) % 360; }
/* the holes for the light */
export function holes(room) { const ws = walls(room.poly); return room.openings.filter(o => isWindow(o) && ws[o.wall]).map(o => ({ o, w: ws[o.wall], a: o.at + 5, b: o.at + o.w - 5, lo: (o.sill || 0) + 4, hi: Math.min(room.h, (o.sill || 0) + o.h) - 5 })); }
const THICK = 13;
/* does the light of direction d reach the point p = [x, height, y]? The thickness of the wall counts. H and ws may be given to save time. */
export function lit(room, p, d, H = holes(room), ws = walls(room.poly), solid = null, own = null) {
  if (d[1] <= 0.012) return false; const f = [d[0], d[2]];
  for (const { w, a, b, lo, hi } of H) {
    const v = f[0] * w.n[0] + f[1] * w.n[1]; if (v > -0.02) continue; const k = (p[0] - w.a[0]) * w.n[0] + (p[2] - w.a[1]) * w.n[1]; if (k < -0.5) continue; let ok = true; // k: how far from this wall
    for (const t of [k / -v, (k + THICK) / -v]) { const x = p[0] + f[0] * t, y = p[2] + f[1] * t, h = p[1] + d[1] * t, s = (x - w.a[0]) * w.t[0] + (y - w.a[1]) * w.t[1]; if (s < a || s > b || h < lo || h > hi) { ok = false; break; } } if (!ok) continue;
    const t = k / -v - 0.5, q = [p[0] + f[0] * t, p[2] + f[1] * t]; if (ws.length > 4 && ws.some(z => z.i !== w.i && crossing([p[0], p[2]], q, z.a, z.b))) continue; if (solid && covered(solid, p, d, t, own)) continue; return true;
  } return false;
}
/* furniture in the way of the light */
function covered(solid, p, d, far, own) { for (const it of solid) { if (it.id === own || topOf(it) <= p[1]) continue; for (const q of parts(it)) { const c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD), dx = p[0] - q.x, dy = p[2] - q.y, o = [dx * c + dy * s, p[1], -dx * s + dy * c], v = [d[0] * c + d[2] * s, d[1], -d[0] * s + d[2] * c], B = [[-q.w / 2, q.w / 2], [upOf(it), topOf(it)], [-q.d / 2, q.d / 2]]; let t0 = 0.5, t1 = far; for (let i = 0; i < 3; i++) { let u = (B[i][0] - o[i]) / v[i], z = (B[i][1] - o[i]) / v[i]; if (u > z) [u, z] = [z, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, z); } if (t0 < t1 - 2) return true; } } return false; }

/* the spots of a piece where the sun matters: where you sit, work, sleep; the screen of a TV */
export const MATTERS = { sofa: 45, corner: 45, armchair: 45, bed: 58, single: 58, crib: 45, desk: 0, dining: 0, round: 0, tv: -1, plant: -2, bench: 0, piano: 0 };
const BY = { sofa: 45, chair: 45, bed: 58, desk: 0, table: 0, tv: -1 }; // and for every other kind by what it is
export const matters = it => (MATTERS[it.kind] !== undefined ? MATTERS[it.kind] : BY[roleOf(it)]);
export function spots(it) {
  const m = matters(it), out = []; if (m === undefined) return out;
  if (m === -1) { const s = screenOf(it), h = s.inch * 1.245; for (const a of [-0.8, 0, 0.8]) for (const b of [-0.3, 0, 0.3]) { const q = toWorld(it, a * s.w / 2, it.d / 2 < 5 ? it.d / 2 + 1 : 5); out.push([q[0], s.h + h * b, q[1]]); } return out; }
  if (m === -2) { for (const a of [-0.6, 0, 0.6]) for (const b of [0.5, 0.8]) { const q = toWorld(it, a * it.w / 2, 0); out.push([q[0], it.h * b, q[1]]); } return out; }
  const h = m || it.h; for (const q of parts(it)) for (const a of [-0.8, -0.4, 0, 0.4, 0.8]) for (const b of [-0.35, 0.15, 0.7]) { const c = toWorld(q, a * q.w / 2, b * q.d / 2); out.push([c[0], h + 1, c[1]]); } return out;
}
/* how much of it lies in the sun, 0 to 1 */
export function share(room, it, d, C) { const P = C && C.P || spots(it); if (!P.length) return 0; const H = C ? C.H : holes(room), ws = C ? C.ws : walls(room.poly), solid = C ? C.solid : room.items.filter(i => !FLAT(i.kind)); let f = null; if (roleOf(it) === 'tv') { f = [-Math.sin(it.r * RAD), Math.cos(it.r * RAD)]; if (f[0] * d[0] + f[1] * d[2] < 0.05) return 0; } let n = 0; for (const p of P) if (lit(room, p, d, H, ws, solid, it.id)) n++; return n / P.length; }
export const LEAST = 0.25;
/* from when to when the sun reaches a piece on the 21st of a month: [[from, to], …] by the clock, in hours.
   sun = { a, where, never }. A quarter of the piece must lie in the sun, for ten minutes at least. */
export function hours(room, it, sun, month) {
  if (!sun || sun.never || sun.a === undefined) return []; const { rise, set, up } = riseSet(sun.where, month); if (up === false) return []; const C = { P: spots(it), H: holes(room), ws: walls(room.poly), solid: room.items.filter(i => !FLAT(i.kind)) }; if (!C.H.length || !C.P.length) return [];
  const step = 1 / 12, out = []; let from = null, last = null; for (let h = Math.floor(rise / step) * step; h <= set + step; h += step) { const s = sunNow(sun.where, month, h), on = s.alt > 1 && share(room, it, towards(s, sun.a), C) >= LEAST; if (on) { if (from === null) { if (out.length && h - out[out.length - 1][1] <= 0.26) from = out.pop()[0]; else from = h; } last = h; } else if (from !== null) { out.push([from, last]); from = null; } } if (from !== null) out.push([from, last]);
  return out.filter(([a, b]) => b - a >= 0.16);
}
/* from when to when the sun comes in at all, through any window: on the floor, on a wall, on a piece. The thickness of the wall counts:
   when the sun stands too much to the side or too high, nothing passes the hole. */
export const passes = (H, d) => d[1] > 0.012 && H.some(({ w, a, b, lo, hi }) => { const v = -(d[0] * w.n[0] + d[2] * w.n[1]); if (v < 0.02) return false; const k = THICK / v; return Math.abs(d[0] * w.t[0] + d[2] * w.t[1]) * k < (b - a) * 0.85 && d[1] * k < (hi - lo) * 0.85; });
export function comesIn(room, sun, month) {
  if (!sun || sun.never || sun.a === undefined) return []; const { rise, set, up } = riseSet(sun.where, month), H = holes(room); if (up === false || !H.length) return []; const step = 1 / 12, out = []; let from = null, last = 0;
  for (let h = Math.floor(rise / step) * step; h <= set + step; h += step) { const s = sunNow(sun.where, month, h), on = s.alt > 1 && passes(H, towards(s, sun.a)); if (on) { if (from === null) from = h; last = h; } else if (from !== null) { out.push([from, last]); from = null; } } if (from !== null) out.push([from, last]); return out.filter(([a, b]) => b - a >= 0.16);
}
/* how many hours of sun fall anywhere on the floor, and when */
export function floorHours(room, sun, month) {
  if (!sun || sun.never || sun.a === undefined) return []; const { rise, set, up } = riseSet(sun.where, month); if (up === false) return []; const b = bounds(room.poly), P = []; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = b[0] + (b[2] - b[0]) * i / 10, y = b[1] + (b[3] - b[1]) * j / 10; if (inside(room.poly, x, y)) P.push([x, 1, y]); } for (const { w, a, b: e } of holes(room)) for (const k of [25, 55]) P.push([w.a[0] + w.t[0] * (a + e) / 2 + w.n[0] * k, 1, w.a[1] + w.t[1] * (a + e) / 2 + w.n[1] * k]);
  const H = holes(room), ws = walls(room.poly), out = []; let from = null, last = 0; for (let h = rise; h <= set; h += 1 / 6) { const s = sunNow(sun.where, month, h), d = towards(s, sun.a), on = s.alt > 1 && P.some(p => lit(room, p, d, H, ws)); if (on) { if (from === null) from = h; last = h; } else if (from !== null) { out.push([from, last]); from = null; } } if (from !== null) out.push([from, last]); return out;
}
/* the four corners on the floor of the light through one window; inner and outer edge of the wall. The light is where both overlap. */
export function patches(room, d) {
  if (d[1] <= 0.03) return []; return holes(room).filter(({ w }) => d[0] * w.n[0] + d[2] * w.n[1] < -0.02).map(({ w, a, b, lo, hi }) => [0, THICK].map(k => [[a, lo], [b, lo], [b, hi], [a, hi]].map(([s, h]) => { const t = h / d[1]; return [w.a[0] + w.t[0] * s - w.n[0] * k - d[0] * t, w.a[1] + w.t[1] * s - w.n[1] * k - d[2] * t]; })));
}
/* 9.24 → "9:15"; quarters are honest enough for a sum with a guessed horizon */
export const clockText = h => { const q = Math.round(((h % 24) + 24) % 24 * 4) % 96; return Math.floor(q / 4) + (q % 4 ? ':' + String(q % 4 * 15).padStart(2, '0') : ''); };

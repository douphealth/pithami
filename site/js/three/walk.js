/* Walking about inside the room: never through a wall, never through a piece. A person is a circle of 14 cm on the floor.
     new Ways(room) → to(from, want) → [[x, y] …] the shortest way to the free place nearest to want, [] when already there
     seats(room) → where one can sit: { id, kind, x, y, h eye height, yaw, tv } ;  atDoor(room, opening) → where one comes in */
import { bounds, free, inside, walls, onWall, crossing, parts, toWorld, clamp, dist, roleOf, upOf, RAD } from './base.js';
export const BODY = 14, ADULT = 158, CHILD = 105, SOFA = 112; // eye heights: a grown person of about 1.70 m, a child of about 1.15 m, someone on a sofa
const G = 10;
export class Ways {
  constructor(room) {
    const b = this.b = bounds(room.poly), nx = this.nx = Math.max(1, Math.floor((b[2] - b[0]) / G)), ny = this.ny = Math.max(1, Math.floor((b[3] - b[1]) / G)); this.room = room; this.ws = walls(room.poly); this.ok = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) this.ok[j * nx + i] = free(room, ...this.at(j * nx + i), BODY) ? 1 : 0;
  }
  at(k) { return [this.b[0] + (k % this.nx + 0.5) * G, this.b[1] + (Math.floor(k / this.nx) + 0.5) * G]; }
  /* the nearest free place that no wall hides */
  near(p) { let best = -1, bd = 1e9; for (let k = 0; k < this.ok.length; k++) { if (!this.ok[k]) continue; const c = this.at(k), d = dist(c, p); if (d < bd && !this.ws.some(w => crossing(p, c, w.a, w.b))) { bd = d; best = k; } } return best; }
  clear(a, b) { const l = dist(a, b), n = Math.ceil(l / 2); for (let i = 0; i <= n; i++) if (!free(this.room, a[0] + (b[0] - a[0]) * i / (n || 1), a[1] + (b[1] - a[1]) * i / (n || 1), BODY - 1.5)) return false; return true; }
  to(from, want) {
    const { nx, ny, ok } = this, start = this.near(from); if (start < 0) return []; if (free(this.room, want[0], want[1], BODY) && free(this.room, from[0], from[1], BODY - 1) && this.clear(from, want)) return [want];
    const D = new Float32Array(ok.length).fill(1e9), P = new Int32Array(ok.length).fill(-1), Q = [[]]; D[start] = 0; Q[0].push(start); // rings of equal distance: steps cost 5 or 7
    for (let q = 0; q < Q.length; q++) for (const k of Q[q] || []) { if (D[k] !== q) continue; const x = k % nx, y = (k - x) / nx; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const n = Y * nx + X; if (!ok[n] || dx && dy && !(ok[y * nx + X] && ok[Y * nx + x])) continue; const c = q + (dx && dy ? 7 : 5); if (c < D[n]) { D[n] = c; P[n] = k; (Q[c] || (Q[c] = [])).push(n); } } }
    let end = start, bd = 1e9; for (let k = 0; k < ok.length; k++) if (D[k] < 1e9) { const d = dist(this.at(k), want); if (d < bd) { bd = d; end = k; } } if (bd > 400) return [];
    const raw = []; for (let k = end; k >= 0; k = P[k]) raw.unshift(this.at(k)); if (free(this.room, want[0], want[1], BODY) && this.clear(raw[raw.length - 1], want)) raw.push(want);
    const out = [raw[0]]; let i = 0; while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !this.clear(raw[i], raw[j])) j--; out.push(raw[j]); i = j; } if (dist(out[0], from) < 3) out.shift(); return out;
  }
}
/* the middle of the picture on a television, and how wide and high it is */
export function screenOf(it) { const up = upOf(it), i = it.inch || (up ? Math.round(it.w / 2.214) : clamp(Math.round(it.w / 2.9 / 5) * 5, 32, 75)), h = i * 1.245; return { x: it.x, y: it.y, h: up ? up + it.h / 2 : it.h + 7 + h / 2, inch: i, w: i * 2.214 }; }
const EYE = { sofa: SOFA, corner: SOFA, armchair: SOFA, bed: 118, single: 118, desk: 120, standing: 160, bunk: 100 }, BY = { sofa: SOFA, chair: SOFA, bed: 118, desk: 120 };
export function seats(room) {
  const L = [], ws = walls(room.poly), tvs = room.items.filter(i => roleOf(i) === 'tv');
  for (const it of room.items) {
    const h = EYE[it.kind] || BY[roleOf(it)]; if (!h) continue; const q = parts(it)[0], desk = roleOf(it) === 'desk', lie = roleOf(it) === 'bed', [x, y] = desk ? toWorld(it, 0, it.d / 2 + 22) : toWorld(q, 0, lie ? -q.d * 0.3 : -q.d * 0.06); if (!inside(room.poly, x, y)) continue; const a = it.r * RAD, f = desk ? [Math.sin(a), -Math.cos(a)] : [-Math.sin(a), Math.cos(a)]; let yaw = Math.atan2(f[0], -f[1]), tv = null, pitch = -0.12;
    /* a television that stands in front and that no wall hides */
    if (!desk) for (const t of tvs) { const s = screenOf(t), dx = s.x - x, dy = s.y - y, l = Math.hypot(dx, dy); if (l < 60 || (dx * f[0] + dy * f[1]) / l < 0.5 || ws.some(w => crossing([x, y], [s.x, s.y], w.a, w.b))) continue; const g = [-Math.sin(t.r * RAD), Math.cos(t.r * RAD)]; if (-(dx * g[0] + dy * g[1]) / l < 0.35) continue; const cm = Math.hypot(l, s.h - h); if (!tv || cm < tv.cm) { tv = { id: t.id, cm, inch: s.inch }; yaw = Math.atan2(dx, -dy); pitch = Math.atan2(s.h - h, l) * 0.8; } }
    L.push({ id: it.id, kind: it.kind, x, y, h, yaw, pitch, tv });
  } return L;
}
/* How large a television suits a distance. Two published rules: the picture should fill at least 30 degrees of what you see (SMPTE EG 18),
   and 40 degrees for a cinema feeling (THX). cm = from eye to screen; the diagonal in inches of a 16:9 picture */
export const inchFor = (cm, deg = 30) => 2 * cm * Math.tan(deg * RAD / 2) * Math.hypot(16, 9) / 16 / 2.54;
export const SIZES = [24, 32, 40, 43, 50, 55, 65, 75, 85, 98];
export const shopSize = v => SIZES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
/* where one stands when coming in through a door, and which way one looks: into the room */
export function atDoor(room, o) { const w = walls(room.poly)[o.wall]; if (!w) return null; const b = bounds(room.poly), p = onWall(w, o.at + o.w / 2, -8), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], f = [w.n[0] * 260 + c[0] - p[0], w.n[1] * 260 + c[1] - p[1]]; return { x: p[0], y: p[1], yaw: Math.atan2(f[0], -f[1]), pitch: -0.12 }; }

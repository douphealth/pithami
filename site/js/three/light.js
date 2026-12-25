/* The light of one moment, and the gentle light that walls, floor and ceiling pass on to each other.
     moment({ alt, lamps, warm }) → colours and strengths for sun, sky, lamps and the picture as a whole
     class Glow: the room as about a hundred flat patches. Which patch sees which is worked out once for a room; a new hour or a new
     colour then costs a few thousandths of a second. The result is a small picture (six directions, three heights, 8 × 8 places)
     that the shader reads: so a red wall tints the ceiling, and the far corner is darker than the one beside the window. */
import { walls, bounds, inside, isWindow, onWall, crossing, clamp, lerp, parts, toLocal, FLAT, isRug, upOf, RAD } from './base.js';
import { lit, holes } from './sun.js';
import { S } from './mesh.js';

const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mul3 = (a, k) => a.map(v => v * k);
/* steps by height of the sun: [height, sun, sky, top of the sky outside, horizon outside] */
const DAY = [[-12, [0, 0, 0], [0.035, 0.05, 0.10], [0.012, 0.02, 0.05], [0.03, 0.045, 0.09]], [-4, [0, 0, 0], [0.16, 0.20, 0.34], [0.06, 0.10, 0.24], [0.42, 0.26, 0.24]], [0.5, [0.5, 0.17, 0.04], [0.55, 0.52, 0.62], [0.20, 0.30, 0.52], [0.95, 0.55, 0.32]], [6, [1.6, 0.86, 0.32], [1.15, 1.10, 1.14], [0.30, 0.46, 0.72], [1.0, 0.80, 0.58]], [16, [2.35, 1.7, 0.98], [1.75, 1.76, 1.80], [0.34, 0.54, 0.80], [0.93, 0.91, 0.84]], [35, [2.6, 2.16, 1.52], [2.05, 2.12, 2.20], [0.32, 0.55, 0.83], [0.86, 0.92, 0.95]], [90, [2.7, 2.32, 1.78], [2.15, 2.22, 2.30], [0.30, 0.53, 0.84], [0.84, 0.91, 0.96]]];
/* o.alt: height of the sun in degrees; o.lamps 0 to 1; o.free: a friendly day that nobody asked an hour for */
export function moment(o = {}) {
  const alt = o.free ? 34 : o.alt === undefined ? 34 : o.alt, lamps = o.lamps === undefined ? 0 : o.lamps; let i = 0; while (i < DAY.length - 2 && alt > DAY[i + 1][0]) i++; const a = DAY[i], b = DAY[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1), [sun, sky, zen, hor] = [1, 2, 3, 4].map(k => mix3(a[k], b[k], t)), day = st(-7, 14, alt);
  return { sun, sky, zen, hor, day, lamps, lamp: mul3([2.5, 1.56, 0.74], lerp(lamps, Math.min(lamps, 0.4), day)) /* by day the eye hardly sees a lamp */, fill: mix3([0.085, 0.10, 0.16], [0.62, 0.62, 0.61], day), show: lerp(lerp(1.7, 0.37, Math.min(1, lamps * 1.4)), 1, day) }; // show: how far the eye opens: wide in the dark, less when lamps burn
}
/* where a piece gives light when it is evening: [x, height, y, strength, 1 = shade open above and below] */
export function lampsOf(room, items = room.items) {
  const L = [], at = (it, x, h, z, k, up) => { const c = Math.cos(it.r * RAD), s = Math.sin(it.r * RAD); L.push([it.x + x * c - z * s, h, it.y + x * s + z * c, k, up]); };
  for (const it of items) { if (it.kind === 'lamp') at(it, 0, it.h - 15, 0, 1, 1); else if (it.kind === 'night') at(it, -it.w * 0.16, it.h + 25, -4, 0.55, 1); else if (it.kind === 'pendant') at(it, 0, upOf(it) + 9, 0, 1.1, 0); else if (it.kind === 'desk') at(it, -it.w / 2 + 28, it.h + 33, -it.d / 2 + 18, 0.45, 1); }
  L.sort((a, b) => b[3] - a[3]); const out = L.slice(0, 3); const b = bounds(room.poly), area = (b[2] - b[0]) * (b[3] - b[1]) / 1e4; // the ceiling lamp: always there, softer when others burn
  let c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; if (!inside(room.poly, c[0], c[1])) { let best = -1; for (let x = b[0] + 30; x < b[2]; x += 30) for (let y = b[1] + 30; y < b[3]; y += 30) if (inside(room.poly, x, y)) { const d = Math.min(...walls(room.poly).map(w => Math.abs((x - w.a[0]) * w.n[0] + (y - w.a[1]) * w.n[1]))); if (d > best) { best = d; c = [x, y]; } } } out.push([c[0], room.h - 14, c[1], (out.length ? 0.75 : 1.5) * clamp(Math.sqrt(area / 14), 0.7, 1.6), 0]); return out;
}

export const N = 8, SLICES = 3; // places along each side, heights
export class Glow {
  constructor(room) {
    const ws = this.ws = walls(room.poly), b = this.bb = bounds(room.poly), H = room.h, P = this.P = [], size = Math.max(70, Math.sqrt((ws.reduce((s, w) => s + w.len, 0) * H + 2 * (b[2] - b[0]) * (b[3] - b[1])) / 120)); this.room = room; this.H = holes(room);
    for (const w of ws) { const n = clamp(Math.round(w.len / size), 1, 12), k = clamp(Math.round(H / size), 2, 4), dw = w.len / n, dh = H / k; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const c = onWall(w, (i + 0.5) * dw, 0), x0 = i * dw, x1 = x0 + dw, y0 = j * dh, y1 = y0 + dh; let open = 0, gap = 0; for (const o of room.openings) if (o.wall === w.i) { const f = Math.max(0, Math.min(x1, o.at + o.w - 4) - Math.max(x0, o.at + 4)) * Math.max(0, Math.min(y1, (o.sill || 0) + o.h - 4) - Math.max(y0, (o.sill || 0) + 4)) / (dw * dh); if (isWindow(o)) open += f; else gap += f; } P.push({ p: [c[0], y0 + dh / 2, c[1]], n: [w.n[0], 0, w.n[1]], a: dw * dh, k: 'w', wall: w.i, open: Math.min(1, open), gap: Math.min(1, gap), du: [w.t[0] * dw, 0, w.t[1] * dw], dv: [0, dh, 0] }); } }
    const nx = clamp(Math.round((b[2] - b[0]) / size), 2, 9), nz = clamp(Math.round((b[3] - b[1]) / size), 2, 9), dx = (b[2] - b[0]) / nx, dz = (b[3] - b[1]) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { let c = 0; for (let u = 0; u < 9; u++) if (inside(room.poly, b[0] + dx * (i + (u % 3 + 0.5) / 3), b[1] + dz * (j + (Math.floor(u / 3) + 0.5) / 3))) c++; if (!c) continue; for (const up of [1, 0]) P.push({ p: [b[0] + dx * (i + 0.5), up ? 0 : H, b[1] + dz * (j + 0.5)], n: [0, up ? 1 : -1, 0], a: dx * dz * c / 9, k: up ? 'f' : 'c', open: 0, gap: 0, du: [dx, 0, 0], dv: [0, 0, dz] }); }
    /* who sees whom */
    const n = this.n = P.length, bent = ws.length > 4, blind = (p, q) => bent && ws.some(w => crossing([p[0], p[2]], [q[0], q[2]], w.a, w.b)), pull = P.map(o => [o.p[0] + o.n[0] * 2, o.p[1], o.p[2] + o.n[2] * 2]), F = this.F = new Float32Array(n * n);
    for (let i = 0; i < n; i++) { let sum = 0; for (let j = 0; j < n; j++) { if (i === j) continue; const f = this.see(P[i].p, P[i].n, P[j]); if (f <= 0 || blind(pull[i], pull[j])) continue; F[i * n + j] = f; sum += f; } if (sum > 0) for (let j = 0; j < n; j++) F[i * n + j] /= Math.max(sum, 0.6); }
    /* the places where the shader asks, in six directions */
    const m = this.m = N * N * SLICES * 6, G = this.G = new Float32Array(m * n), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; this.good = new Uint8Array(N * N);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const X = b[0] + (b[2] - b[0]) * (x + 0.5) / N, Z = b[1] + (b[3] - b[1]) * (z + 0.5) / N; if (!inside(room.poly, X, Z)) continue; this.good[z * N + x] = 1; const hide = pull.map(q => blind([X, 0, Z], q)); for (let s = 0; s < SLICES; s++) { const p = [X, H * (s + 0.5) / SLICES, Z]; D.forEach((d, k) => { const r = ((s * 6 + k) * N * N + z * N + x) * n; let sum = 0; for (let j = 0; j < n; j++) { if (hide[j]) continue; const f = this.see(p, d, P[j]); if (f > 0) { G[r + j] = f; sum += f; } } if (sum > 0) for (let j = 0; j < n; j++) G[r + j] /= Math.max(sum, 0.6); }); } }
    this.px = new Uint8Array(6 * N * SLICES * N * 4); this.E = new Float32Array(n * 3); this.B = new Float32Array(n * 3);
  }
  see(p, n, q) { const x = q.p[0] - p[0], y = q.p[1] - p[1], z = q.p[2] - p[2], d = x * x + y * y + z * z, l = Math.sqrt(d) || 1, a = (x * n[0] + y * n[1] + z * n[2]) / l, b = -(x * q.n[0] + y * q.n[1] + z * q.n[2]) / l; return a > 0 && b > 0 ? a * b * q.a / (Math.PI * d + q.a) : 0; }
  /* col: the 32 colours of the painter; wall(i) → its colour [r, g, b]; M a moment; d the way to the sun; lamps from lampsOf() */
  light(col, wall, M, d, lamps, items) {
    const { P, n, F, E, B, room } = this, at = s => [col[s * 4], col[s * 4 + 1], col[s * 4 + 2]], floor = at(S.floor), ceil = at(S.ceil), rug = at(S.rug), solid = items.filter(i => !FLAT(i.kind)), rugs = items.filter(isRug), sunny = d && d[1] > 0.012 && M.sun[0] > 0.01, rho = new Float32Array(n * 3), dir = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const q = P[i]; let c; if (q.k === 'c') c = ceil; else if (q.k === 'w') c = wall(q.wall).map((v, k) => v * (1 - q.open - q.gap) + (q.gap * [0.5, 0.45, 0.38][k])); else { c = floor; if (rugs.some(r => { const l = toLocal(r, q.p[0], q.p[2]); return Math.abs(l[0]) < r.w / 2 && Math.abs(l[1]) < r.d / 2; })) c = rug; if (solid.some(o => parts(o).some(r => { const l = toLocal(r, q.p[0], q.p[2]); return Math.abs(l[0]) < r.w / 2 && Math.abs(l[1]) < r.d / 2; }))) c = c.map(v => v * 0.55 + 0.06); }
      let s = 0; if (sunny) { const k = q.n[0] * d[0] + q.n[1] * d[1] + q.n[2] * d[2]; if (k > 0) { for (let u = 0; u < 9; u++) { const a = (u % 3 + 0.5) / 3 - 0.5, b = (Math.floor(u / 3) + 0.5) / 3 - 0.5; if (lit(room, [q.p[0] + q.du[0] * a + q.dv[0] * b + q.n[0], q.p[1] + q.dv[1] * b + q.n[1], q.p[2] + q.du[2] * a + q.dv[2] * b + q.n[2]], d, this.H, this.ws)) s += k / 9; } } }
      let l = 0; if (M.lamps > 0.01) for (const w of lamps) { const x = [w[0] - q.p[0], w[1] - q.p[1], w[2] - q.p[2]], r = x[0] ** 2 + x[1] ** 2 + x[2] ** 2, h = Math.sqrt(r) || 1, c2 = (x[0] * q.n[0] + x[1] * q.n[1] + x[2] * q.n[2]) / h; if (c2 > 0) l += w[3] * c2 * beam(-x[1] / h, w[4]) / (r / 1e4 + 0.12); }
      for (let k = 0; k < 3; k++) { rho[i * 3 + k] = Math.min(0.86, c[k]); dir[i * 3 + k] = M.sun[k] * s + M.lamp[k] * l; B[i * 3 + k] = rho[i * 3 + k] * dir[i * 3 + k] + q.open * M.sky[k]; }
    }
    for (let round = 0; round < 4; round++) { for (let i = 0; i < n; i++) { let r = 0, g = 0, b = 0; const o = i * n; for (let j = 0; j < n; j++) { const f = F[o + j]; if (f) { r += f * B[j * 3]; g += f * B[j * 3 + 1]; b += f * B[j * 3 + 2]; } } E[i * 3] = r; E[i * 3 + 1] = g; E[i * 3 + 2] = b; } for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) B[i * 3 + k] = rho[i * 3 + k] * (dir[i * 3 + k] + E[i * 3 + k]) + P[i].open * M.sky[k]; }
    /* only what comes from walls, floor and ceiling: windows, sun and lamps shine by themselves in the shader */
    const U = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) U[i * 3 + k] = B[i * 3 + k] - P[i].open * M.sky[k]; const px = this.px, W = 6 * N, val = new Float32Array(N * N * 3), H = SLICES * N;
    for (let s = 0; s < SLICES; s++) for (let q = 0; q < 6; q++) {
      const base = (s * 6 + q) * N * N; for (let c = 0; c < N * N; c++) { if (!this.good[c]) continue; let r = 0, g = 0, b = 0; const o = (base + c) * n; for (let j = 0; j < n; j++) { const f = this.G[o + j]; if (f) { r += f * U[j * 3]; g += f * U[j * 3 + 1]; b += f * U[j * 3 + 2]; } } val[c * 3] = r; val[c * 3 + 1] = g; val[c * 3 + 2] = b; }
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let c = z * N + x; if (!this.good[c]) { let bd = 1e9; for (let k = 0; k < N * N; k++) if (this.good[k]) { const e = (k % N - x) ** 2 + (Math.floor(k / N) - z) ** 2; if (e < bd) { bd = e; c = k; } } } const o = ((s * N + z) * W + q * N + x) * 4; for (let k = 0; k < 3; k++) px[o + k] = clamp(Math.sqrt(val[c * 3 + k] / 4), 0, 1) * 255; px[o + 3] = 255; }
    } void H; const sum = [0, 0, 0]; let all = 0; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) sum[k] += (U[i * 3 + k] + 0.15 * M.fill[k] * P[i].a / P[i].a) * P[i].a; all += P[i].a; } const y = (sum[0] + sum[1] + sum[2]) / 3; this.mean = y / all; this.hue = sum.map(v => v / y); return px;
  }
}
/* a lamp with a shade: bright above and below, soft through the cloth. y: up (1) or down (-1); the same rule as in the shader */
export const beam = (y, shade) => (shade ? 0.24 + 0.95 * st(0.40, 0.72, Math.abs(y)) : 0.75 + 0.25 * st(0.1, -0.6, y));

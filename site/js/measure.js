/* Measuring maths, no camera or page code here so that it can be tested against known rooms.
   photo: one wall, a sheet of known size on it, camera solved by least squares, margin from the covariance.
   turn:  stand still, point the phone at each corner, phone height gives the distance.
   ar:    rays against known floor and wall planes. */
import { RAD, clamp, dist, clockwise } from './geom.js';

export const REFS = { a4p: [21, 29.7], a4l: [29.7, 21], card: [8.56, 5.398] };

/* ---- small linear algebra ---- */
export function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-14) return null; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; if (k) for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; } } return M.map((r, i) => r[n] / r[i]); }
export function invert(A) { const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => i === j ? 1 : 0)]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-14) return null; [M[c], M[p]] = [M[p], M[c]]; const k = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= k; for (let r = 0; r < n; r++) if (r !== c) { const q = M[r][c]; if (q) for (let j = 0; j < 2 * n; j++) M[r][j] -= q * M[c][j]; } } return M.map(r => r.slice(n)); }
export function homography(src, dst) { const A = [], b = []; src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }); const h = solve(A, b); return h && [...h, 1]; }
export const warp = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
export function inv3(m) { const [a, b, c, d, e, f, g, h, i] = m, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(v => v / D); }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = v => Math.hypot(...v), mulV = (v, k) => v.map(x => x * k);
function rot(r) { const t = len(r); if (t < 1e-9) return [1, -r[2], r[1], r[2], 1, -r[0], -r[1], r[0], 1]; const [x, y, z] = mulV(r, 1 / t), c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; }
function unrot(R) { const c = clamp((R[0] + R[4] + R[8] - 1) / 2, -1, 1), t = Math.acos(c); if (t < 1e-6) return [0, 0, 0]; const v = [R[7] - R[5], R[2] - R[6], R[3] - R[1]]; if (Math.PI - t < 1e-3) { const x = [Math.sqrt(Math.max(0, (R[0] + 1) / 2)), Math.sqrt(Math.max(0, (R[4] + 1) / 2)), Math.sqrt(Math.max(0, (R[8] + 1) / 2))]; if (R[1] < 0) x[1] = -x[1]; if (R[2] < 0) x[2] = -x[2]; return mulV(x, t); } return mulV(v, t / (2 * Math.sin(t))); }

/* Wall photo. wall: 4 image points (bottom left, bottom right, top right, top left). ref: same order for the sheet.
   opt: size [w,h] of the sheet, or known {h} / {w} of the wall; img [W,H] pixels; f focal in pixels if the photo tells it; sigma = pointing error in pixels. */
export function solveWall(wall, ref, opt) {
  const [IW, IH] = opt.img, S = Math.max(IW, IH), nx = p => [(p[0] - IW / 2) / S, (IH / 2 - p[1]) / S], P = wall.map(nx), Q = ref ? ref.map(nx) : null, sg = (opt.sigma || S * 0.0012) / S, f0 = opt.f ? opt.f / S : 0.74, sf = opt.f ? 0.04 : 0.3;
  const H = homography([[0, 0], [1, 0], [1, 1], [0, 1]], P); if (!H) return null; const h1 = [H[0], H[3], H[6]], h2 = [H[1], H[4], H[7]], h3 = [H[2], H[5], H[8]]; let f = f0; { const f2 = -(h1[0] * h2[0] + h1[1] * h2[1]) / (h1[2] * h2[2]); if (f2 > 0.2 && f2 < 4 && Math.abs(h1[2] * h2[2]) > 0.004 && !opt.f) f = Math.sqrt(f2); }
  const un = v => [v[0] / f, v[1] / f, -v[2]]; // camera looks along -z
  const a = un(h1), b = un(h2), c = un(h3); let W = len(a), Ht = len(b), k = 1; const Hi = inv3(H), uv = Q ? Q.map(p => warp(Hi, p[0], p[1])) : null, size = opt.size;
  if (Q) { const d = (i, j) => Math.hypot((uv[i][0] - uv[j][0]) * W, (uv[i][1] - uv[j][1]) * Ht); k = (2 * size[0] / (d(0, 1) + d(3, 2)) + 2 * size[1] / (d(0, 3) + d(1, 2))) / 2; } else k = opt.h ? opt.h / Ht : opt.w / W;
  const zs = c[2] < 0 ? 1 : -1, r1 = mulV(a, zs / W), r2 = mulV(b, zs / Ht); let r3 = cross(r1, r2); { const l = len(r3); r3 = mulV(r3, 1 / l); } const r2o = cross(r3, r1), R = [r1[0], r2o[0], r3[0], r1[1], r2o[1], r3[1], r1[2], r2o[2], r3[2]], t = mulV(c, k * zs); W *= k; Ht *= k;
  let phi = 0, rx = 0, ry = 0; if (Q) { rx = uv.reduce((s, p) => s + p[0], 0) / 4 * W; ry = uv.reduce((s, p) => s + p[1], 0) / 4 * Ht; }
  let x = [Math.log(f), ...unrot(R), t[0] / 100, t[1] / 100, t[2] / 100, Math.log(W), Math.log(Ht), ...(Q ? [rx / 100, ry / 100, phi] : [])];
  const model = x => { const f = Math.exp(x[0]), R = rot([x[1], x[2], x[3]]), T = [x[4] * 100, x[5] * 100, x[6] * 100], W = Math.exp(x[7]), H = Math.exp(x[8]), pr = (X, Y) => { const p = [R[0] * X + R[1] * Y + T[0], R[3] * X + R[4] * Y + T[1], R[6] * X + R[7] * Y + T[2]]; return [-f * p[0] / p[2], -f * p[1] / p[2]]; }, o = [pr(0, 0), pr(W, 0), pr(W, H), pr(0, H)]; if (Q) { const c = Math.cos(x[11]), s = Math.sin(x[11]); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = u * size[0] / 2, Y = v * size[1] / 2; o.push(pr(x[9] * 100 + X * c - Y * s, x[10] * 100 + X * s + Y * c)); } } return o; };
  const obs = Q ? P.concat(Q) : P, res = x => { const m = model(x), r = []; m.forEach((p, i) => r.push((p[0] - obs[i][0]) / sg, (p[1] - obs[i][1]) / sg)); r.push((x[0] - Math.log(f0)) / sf); if (Q) r.push(x[11] / 0.06); if (opt.h) r.push((x[8] - Math.log(opt.h)) * opt.h / 1); if (opt.w) r.push((x[7] - Math.log(opt.w)) * opt.w / 1); return r; };
  let r = res(x), E = r.reduce((s, v) => s + v * v, 0), mu = 1e-3, N; const jac = () => { const J = x.map((v, j) => { const h = 1e-6 * Math.max(1, Math.abs(v)), y = x.slice(); y[j] += h; const q = res(y); return q.map((u, i) => (u - r[i]) / h); }); N = J.map(a => J.map(b => a.reduce((s, v, i) => s + v * b[i], 0))); return J.map(a => -a.reduce((s, v, i) => s + v * r[i], 0)); };
  for (let it = 0; it < 60; it++) { const g = jac(); let ok = false; for (let q = 0; q < 10; q++) { const A = N.map((row, i) => row.map((v, j) => i === j ? v * (1 + mu) + 1e-12 : v)), d = solve(A, g); if (!d) break; const y = x.map((v, i) => v + d[i]), s = res(y), e = s.reduce((a, v) => a + v * v, 0); if (e < E) { const gain = E - e; x = y; r = s; E = e; mu = Math.max(1e-9, mu / 5); ok = gain > 1e-9; break; } mu *= 4; } if (!ok) break; }
  jac(); const C = invert(N); if (!C) return null; W = Math.exp(x[7]); Ht = Math.exp(x[8]); const dof = Math.max(1, r.length - x.length), over = Math.sqrt(Math.max(1, E / dof)), lens = 0.004, m = (i, v) => 2 * v * Math.hypot(Math.sqrt(Math.max(0, C[i][i])) * over, lens);
  const Hm = homography([[0, 0], [W, 0], [W, Ht], [0, Ht]], wall), Hq = inv3(Hm);
  return { w: W, h: Ht, ew: m(7, W), eh: m(8, Ht), f: Math.exp(x[0]) * S, fit: Math.sqrt(E / obs.length / 2) * sg * S, toWall: (px, py) => warp(Hq, px, py), toImage: (X, Y) => warp(Hm, X, Y) };
}
/* a door or window marked by two opposite corners on the same photo */
export function boxOnWall(sol, p, q) { const a = sol.toWall(...p), b = sol.toWall(...q), at = Math.max(0, Math.min(a[0], b[0])), w = Math.abs(a[0] - b[0]), lo = Math.max(0, Math.min(a[1], b[1])), h = Math.abs(a[1] - b[1]); return { at, w, sill: lo < 6 ? 0 : lo, h: lo < 6 ? h + lo : h, e: Math.max(1, w * sol.ew / sol.w + 1) }; }
/* focal length from the photo file itself (JPEG, 35 mm equivalent) */
export function focal35(buf) {
  const d = new DataView(buf); if (d.byteLength < 12 || d.getUint16(0) !== 0xFFD8) return 0; let p = 2; while (p + 4 < d.byteLength) { const m = d.getUint16(p), l = d.getUint16(p + 2); if (m === 0xFFE1 && d.getUint32(p + 4) === 0x45786966) { const t = p + 10, le = d.getUint16(t) === 0x4949, u2 = o => d.getUint16(o, le), u4 = o => d.getUint32(o, le); try { const ifd = o => { const n = u2(o), r = {}; for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; r[u2(e)] = [u2(e + 2), e + 8]; } return r; }; const a = ifd(t + u4(t + 4)); if (!a[0x8769]) return 0; const b = ifd(t + u4(a[0x8769][1])); if (b[0xA405]) return u2(b[0xA405][1]); } catch (e) { return 0; } return 0; } if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break; p += 2 + l; } return 0;
}
export const focalPx = (f35, w, h) => f35 ? f35 * Math.hypot(w, h) / 43.27 : 0;

/* ---- turning on the spot ---- */
export function lookDir(alpha, beta, gamma) { // where the back camera points; x east, y north, z up
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g); return [-(cA * sG + sA * sB * cG), -(sA * sG - cA * sB * cG), -(cB * cG)];
}
export function meanDir(L) { const s = [0, 0, 0]; for (const v of L) for (let i = 0; i < 3; i++) s[i] += v[i]; return mulV(s, 1 / len(s)); }
/* a spot from one sighting. at: 'floor' or 'ceiling'. plan coordinates: x east, y south, cm */
export function sight(v, camH, at = 'floor', roomH = 0) { const flat = Math.hypot(v[0], v[1]), rise = at === 'ceiling' ? roomH - camH : -camH, k = v[2] / flat; if (at === 'floor' && k > -0.05 || at === 'ceiling' && (k < 0.05 || rise <= 0)) return null; const d = rise / k, A = Math.abs(rise), e = Math.hypot(0.5 * RAD * (A * A + d * d) / A, 0.7 * RAD * d); return { x: v[0] / flat * d, y: -v[1] / flat * d, d, e }; }
export const heightAt = (v, camH, d) => camH + d * v[2] / Math.hypot(v[0], v[1]);

/* ---- augmented reality, metres, y up ---- */
export function rayFloor(o, d, y) { const t = (y - o[1]) / d[1]; return t > 0.05 && t < 15 ? [o[0] + d[0] * t, y, o[2] + d[2] * t] : null; }
export function rayPost(o, d, p) { // height on the vertical line above floor spot p where the ray passes closest
  const w = [o[0] - p[0], o[2] - p[2]], q = d[0] * d[0] + d[2] * d[2]; if (q < 1e-4) return null; const t = -(w[0] * d[0] + w[1] * d[2]) / q; if (t < 0) return null; const x = w[0] + d[0] * t, z = w[1] + d[2] * t; return { y: o[1] + d[1] * t - p[1], miss: Math.hypot(x, z), t };
}
export function rayWall(o, d, a, b) { // spot on the wall that stands on floor line a-b: along, height
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), t = [(b[0] - a[0]) / L, (b[2] - a[2]) / L], n = [-t[1], t[0]], den = d[0] * n[0] + d[2] * n[1]; if (Math.abs(den) < 1e-4) return null; const k = ((a[0] - o[0]) * n[0] + (a[2] - o[2]) * n[1]) / den; if (k < 0.05) return null; const x = o[0] + d[0] * k, z = o[2] + d[2] * k; return { at: (x - a[0]) * t[0] + (z - a[2]) * t[1], y: o[1] + d[1] * k - a[1], len: L, k };
}

/* ---- from marks to a room ---- */
/* pulls almost right angles to exactly right angles; leaves truly slanted walls alone */
export function squareUp(pts, tol = 12) {
  const n = pts.length; let sx = 0, sy = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = dist(a, b), t = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4; sx += Math.cos(t) * l; sy += Math.sin(t) * l; } const th = Math.atan2(sy, sx) / 4, c = Math.cos(-th), s = Math.sin(-th), P = pts.map(([x, y]) => [x * c - y * s, x * s + y * c]), kind = P.map((a, i) => { const b = P[(i + 1) % n], t = Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, m = ((t % 90) + 90) % 90, off = Math.min(m, 90 - m); return off > tol ? 0 : Math.round(t / 90) % 2 === 0 ? 1 : 2; });
  const X = P.map(p => p[0]), Y = P.map(p => p[1]); const run = (k, V) => { const seen = new Set(); for (let i = 0; i < n; i++) { if (kind[i] !== k || seen.has(i)) continue; let a = i; while (kind[(a + n - 1) % n] === k && (a + n - 1) % n !== i) a = (a + n - 1) % n; const ids = [a]; let j = a; while (kind[j] === k && !seen.has(j)) { seen.add(j); j = (j + 1) % n; ids.push(j); } const u = [...new Set(ids)], m = u.reduce((s, q) => s + V[q], 0) / u.length; for (const q of u) V[q] = m; } }; run(1, Y); run(2, X);
  const out = P.map((p, i) => [X[i], Y[i]]), moved = Math.max(...out.map((p, i) => dist(p, P[i]))), all = kind.every(k => k); return { poly: out, moved, square: all, turn: th };
}
/* walls measured one by one going round clockwise; turn: 1 = right corner, -1 = corner that sticks into the room */
export function joinWalls(L) {
  const dir = [[1, 0], [0, 1], [-1, 0], [0, -1]]; let d = 0; const D = L.map(w => { const r = d; d = (d + (w.turn === -1 ? 3 : 1)) % 4; return r; }); if (d !== 0) return null; const len = L.map(w => w.len), v = L.map(w => (w.err || 2) ** 2), miss = [0, 0]; for (const ax of [0, 1]) { let s = 0, q = 0; L.forEach((w, i) => { const k = dir[D[i]][ax]; s += k * len[i]; q += k * k * v[i]; }); miss[ax] = s; if (q) L.forEach((w, i) => { const k = dir[D[i]][ax]; if (k) len[i] -= k * s * v[i] / q; }); }
  let p = [0, 0]; const poly = L.map((w, i) => { const a = p; p = [p[0] + dir[D[i]][0] * len[i], p[1] + dir[D[i]][1] * len[i]]; return a; }); if (len.some(l => l < 5)) return null; return { poly, len, miss: Math.hypot(...miss) };
}
/* moves the plan so that it starts at 0,0 and is clockwise */
export function tidy(poly) { let p = clockwise(poly); const x = Math.min(...p.map(q => q[0])), y = Math.min(...p.map(q => q[1])); p = p.map(q => [q[0] - x, q[1] - y]); let k = 0; p.forEach((q, i) => { if (q[0] + q[1] < p[k][0] + p[k][1] - 0.5) k = i; }); return p.slice(k).concat(p.slice(0, k)); }

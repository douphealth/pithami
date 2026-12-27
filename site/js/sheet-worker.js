/* A sheet of A4 paper in a photo: the one thing in every home whose size is known to a hair. This file holds the sums, sheet.js is the page's side.
     seek({ data, w, h, S, f, ferr, up, uperr, lab, dep, dw, dh, letter })  → { list: places that could be a sheet, … }       on a small copy of the photo
     judge({ parts: [{ data, x, y, w, h }], … })                          → the sheet or null                               each place with all its dots
   How: 1 a sheet is brighter than what it lies on, in every colour. All bright islands of the picture, at every brightness at once (a tree of islands),
        those that keep their shape over a good range of brightness are looked at. 2 four straight sides. 3 the sides must be those of a true 21 × 29.7 cm sheet
        that lies flat or hangs upright, seen through this lens: a tile, a window, a book or a patch of sun is not. 4 the sides again, to a part of a dot, in the full photo.
        5 blank, even, no more coloured than the light, sharp edges, darker all around, size in keeping with the distances of the depth net.
   A wrong find would spoil the whole room, a missed one costs a question: in doubt the answer is null.
   Axes of the camera: right, up, ahead (so a cross product points the other way than in the school book). Places in dots: from the middle of the photo, y up. */
import { FLOOR, CEIL } from './scan-geo.js';
const RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sq = v => v * v;
const med = L => { const a = Array.from(L).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, mean = L => { let s = 0; for (const v of L) s += v; return s / L.length; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export const A4 = [29.7, 21], LETTER = [27.94, 21.59];
/* light instead of the numbers in the file: only there is half way between two colours really half way */
const LIN = new Float32Array(256).map((_, i) => i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4);

/* ---------- 1 islands of light ---------- */
/** Every island of dots brighter than t, for all t at once: par = the next larger island (its first dot), area = how many dots. Union-find over the dots from bright to dark. */
function tree(M, w, h) {
  const n = w * h, H = new Uint32Array(257), O = new Int32Array(n), par = new Int32Array(n), z = new Int32Array(n).fill(-1), area = new Int32Array(n).fill(1), rim = new Uint8Array(n);
  for (let i = 0; i < n; i++) H[M[i] + 1]++; for (let i = 0; i < 256; i++) H[i + 1] += H[i]; for (let i = 0; i < n; i++) O[H[M[i]]++] = i;
  const root = p => { let r = p; while (z[r] !== r) r = z[r]; while (z[p] !== r) { const q = z[p]; z[p] = r; p = q; } return r; };
  for (let i = n - 1; i >= 0; i--) {
    const p = O[i], x = p % w; par[p] = z[p] = p;
    if (x > 0 && z[p - 1] >= 0) { const r = root(p - 1); if (r !== p) par[r] = z[r] = p; } if (x < w - 1 && z[p + 1] >= 0) { const r = root(p + 1); if (r !== p) par[r] = z[r] = p; }
    if (p >= w && z[p - w] >= 0) { const r = root(p - w); if (r !== p) par[r] = z[r] = p; } if (p < n - w && z[p + w] >= 0) { const r = root(p + w); if (r !== p) par[r] = z[r] = p; }
  }
  for (let i = 0; i < n; i++) { const p = O[i], q = par[p]; if (M[par[q]] === M[q]) par[p] = par[q]; }
  for (let i = n - 1; i > 0; i--) { const p = O[i], x = p % w; if (x === 0 || x === w - 1 || p < w || p >= n - w) rim[p] = 1; if (par[p] !== p) { area[par[p]] += area[p]; if (rim[p]) rim[par[p]] = 1; } }
  return { par, area, rim, O };
}
/** islands that stay as they are while the limit moves: { p, t: the limit half way, life: over how many steps of brightness } */
function islands(M, w, h, least, most) {
  const { par, area, rim, O } = tree(M, w, h), n = w * h, L = [], taken = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = O[i]; if (area[p] < least || area[p] > most || rim[p] || M[par[p]] === M[p]) continue;
    let q = p; const top = area[p] * (1.06 + 3.2 / Math.sqrt(area[p])); while (area[par[q]] <= top && par[q] !== q && !rim[par[q]]) q = par[q]; const life = M[p] - M[par[q]]; if (life >= 9) L.push([life, p, M[par[q]]]);
  }
  L.sort((a, b) => b[0] - a[0] || area[b[1]] - area[a[1]]); const out = [];
  for (const [life, p, low] of L) { let q = p, no = false; const way = []; while (M[q] > low) { if (taken[q]) { no = true; break; } way.push(q); if (par[q] === q) break; q = par[q]; } if (no) continue; for (const k of way) taken[k] = 1; out.push({ p, t: (M[p] + low) / 2, life }); if (out.length > 400) break; }
  return out;
}
/** the dots of one island: its hull and how well it is filled */
function island(M, w, h, p, t, mark, id, Q) {
  let n = 1, x0 = w, x1 = 0, y0 = h, y1 = 0; Q[0] = p; mark[p] = id;
  for (let i = 0; i < n; i++) { const q = Q[i], x = q % w, y = q / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x > 0 && M[q - 1] >= t && mark[q - 1] !== id) { mark[q - 1] = id; Q[n++] = q - 1; } if (x < w - 1 && M[q + 1] >= t && mark[q + 1] !== id) { mark[q + 1] = id; Q[n++] = q + 1; } if (y > 0 && M[q - w] >= t && mark[q - w] !== id) { mark[q - w] = id; Q[n++] = q - w; } if (y < h - 1 && M[q + w] >= t && mark[q + w] !== id) { mark[q + w] = id; Q[n++] = q + w; } }
  // the left and the right end of every row are enough for the hull
  const T = []; for (let y = y0; y <= y1; y++) { let a = x0, b = x1; while (a < x1 && mark[y * w + a] !== id) a++; while (b > a && mark[y * w + b] !== id) b--; T.push([a, y], [a, y + 1], [b + 1, y], [b + 1, y + 1]); }
  return { n, hull: hull(T), box: [x0, y0, x1 + 1, y1 + 1] };
}
function hull(T) { T.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const H = []; for (const p of L) { while (H.length > 1 && c(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; }; return [...half(T), ...half(T.slice().reverse())]; }
const size = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return Math.abs(s) / 2; };
/** the hull with four corners: sides are left out one by one, always the one that adds the least; a corner that is hidden comes back in this way */
function four(P) {
  P = P.slice(); while (P.length > 4) { let best = 1e18, at = -1, put = null; const n = P.length;
    for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - d[0], vy = c[1] - d[1], det = ux * vy - uy * vx; if (Math.abs(det) < 1e-9) continue; const s = ((d[0] - a[0]) * vy - (d[1] - a[1]) * vx) / det, r = ((d[0] - a[0]) * uy - (d[1] - a[1]) * ux) / det; if (s < 1 || r < 1) continue; const q = [a[0] + s * ux, a[1] + s * uy], more = Math.abs((q[0] - b[0]) * (c[1] - b[1]) - (q[1] - b[1]) * (c[0] - b[0])) / 2; if (more < best) { best = more; at = i; put = q; } }
    if (at < 0) return null; const j = (at + 1) % P.length; P[at] = put; P.splice(j, 1); } return P.length === 4 ? P : null;
}

/* ---------- 2 four straight sides, to a part of a dot ---------- */
/** colour (as light) between the dots; I = { data, w, h } with places from the top left corner, the middle of the first dot is 0.5, 0.5 */
function pick(I, x, y, o) { x = clamp(x - 0.5, 0, I.w - 1.001); y = clamp(y - 0.5, 0, I.h - 1.001); const a = x | 0, b = y | 0, u = x - a, v = y - b, d = I.data, i = (b * I.w + a) * 4, j = i + I.w * 4, p = (1 - u) * (1 - v), q = u * (1 - v), r = (1 - u) * v, s = u * v; for (let c = 0; c < 3; c++) o[c] = p * LIN[d[i + c]] + q * LIN[d[i + 4 + c]] + r * LIN[d[j + c]] + s * LIN[d[j + 4 + c]]; return o; }
/** One side from A to B, the inside to the right of the way (clockwise corners, y down). Looks within r dots of the line for the place half way between inside and outside.
    → { a, b: distance of the true side from A and from B (inwards is plus), sa, sb: their doubt, rms, seen: part of the side that shows, step: inside − outside, wide: 20 to 80 % of the change in dots } */
function side(I, A, B, r, last) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), tx = (B[0] - A[0]) / L, ty = (B[1] - A[1]) / L, nx = -ty, ny = tx, N = Math.round(clamp(L / 1.5, 10, 150)), st = Math.max(0.25, r / 24), K = Math.round(r / st), W = 2 * K + 1, V = new Float32Array(N * W * 3), o = [0, 0, 0], pos = i => 0.05 + 0.9 * (i + 0.5) / N;
  for (let i = 0; i < N; i++) { const s = pos(i) * L; for (let k = 0; k < W; k++) { const e = (k - K) * st; pick(I, A[0] + tx * s + nx * e, A[1] + ty * s + ny * e, o); V.set(o, (i * W + k) * 3); } }
  const C = [0, 0, 0], lo = [0, 0, 0], hi = [0, 0, 0], e = Math.max(2, Math.round(K * 0.45)); for (let i = 0; i < N; i++) for (let k = 0; k < e; k++) for (let c = 0; c < 3; c++) { lo[c] += V[(i * W + k) * 3 + c]; hi[c] += V[(i * W + W - 1 - k) * 3 + c]; }
  for (let c = 0; c < 3; c++) { lo[c] /= N * e; hi[c] /= N * e; C[c] = (hi[c] - lo[c]) / (hi[c] + lo[c] + 0.01); } const G = new Float32Array(N * W); for (let i = 0; i < N * W; i++) G[i] = C[0] * V[i * 3] + C[1] * V[i * 3 + 1] + C[2] * V[i * 3 + 2]; // seen along the way from one colour to the other
  const X = [], Y = [], w3 = Math.max(1, Math.round(N / 60)), P = new Float32Array(W), step = dot(C, hi) - dot(C, lo); if (!(step > 0)) return null;
  for (let i = 0; i < N; i++) {
    P.fill(0); let m = 0; for (let j = Math.max(0, i - w3); j <= Math.min(N - 1, i + w3); j++, m++) for (let k = 0; k < W; k++) P[k] += G[j * W + k]; let a = 0, b = 0; for (let k = 0; k < W; k++) P[k] /= m; for (let k = 0; k < e; k++) { a += P[k]; b += P[W - 1 - k]; } a /= e; b /= e; if (b - a < 0.4 * step) continue;
    const half = (a + b) / 2; let at = NaN; for (let k = 1; k < W; k++) if (P[k - 1] < half && P[k] >= half) { const q = (k - 1 + (half - P[k - 1]) / (P[k] - P[k - 1]) - K) * st; if (!(Math.abs(at) < Math.abs(q))) at = q; } if (at === at) { X.push(pos(i)); Y.push(at); }
  }
  if (X.length < 0.3 * N || X.length < 6) return null;
  // a straight line through them that does not care for the few that are off
  let a = med(Y), b = 0, s0 = Math.max(0.3, r / 6); const W2 = new Float32Array(X.length); let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (let it = 0; it < 12; it++) { sw = sx = sy = sxx = sxy = 0; for (let i = 0; i < X.length; i++) { const u = X[i] - 0.5, d = Y[i] - a - b * u, w = W2[i] = 1 / sq(1 + sq(d / (2 * s0))); sw += w; sx += w * u; sy += w * Y[i]; sxx += w * u * u; sxy += w * u * Y[i]; } const det = sw * sxx - sx * sx; if (det < 1e-9) return null; b = (sw * sxy - sx * sy) / det; a = (sy - b * sx) / sw; const D = Y.map((y, i) => Math.abs(y - a - b * (X[i] - 0.5))); s0 = clamp(med(D) * 1.5, 0.06, r / 5); }
  let good = 0, ss = 0; for (let i = 0; i < X.length; i++) { const d = Y[i] - a - b * (X[i] - 0.5); if (Math.abs(d) < 3.5 * s0 + 0.25) { good++; ss += d * d; } } if (good < 6) return null; const rms = Math.sqrt(ss / good), ne = Math.max(2.5, good / (3 * w3)), va = rms * rms / ne;
  const R = { a: a - b / 2, b: a + b / 2, sd: Math.sqrt(va * 4), rms, seen: good / N, step, wide: 0, bow: 0, L };
  if (last) { // how sharp, and how bent
    const S = new Float32Array(W), m = new Float32Array(W); for (let i = 0; i < N; i++) { const d = a + b * (pos(i) - 0.5); for (let k = 0; k < W; k++) { const j = k + d / st, q = Math.floor(j), f = j - q; if (q < 0 || q > W - 2) continue; S[k] += G[i * W + q] * (1 - f) + G[i * W + q + 1] * f; m[k]++; } } for (let k = 0; k < W; k++) S[k] /= m[k] || 1; const A0 = mean(S.subarray(1, e)), B0 = mean(S.subarray(W - e, W - 1)), at = v => { const t = A0 + (B0 - A0) * v; for (let k = v < 0.5 ? K + 1 : K - 1; k > 0 && k < W; k += v < 0.5 ? -1 : 1) if (v < 0.5 ? S[k] <= t : S[k] >= t) return (k - K) * st; return v < 0.5 ? -r : r; }; R.wide = at(0.8) - at(0.2);
    let p = 0, q = 0; for (let i = 0; i < X.length; i++) { const d = Y[i] - a - b * (X[i] - 0.5), u = sq(X[i] - 0.5) - 1 / 12; if (Math.abs(d) < 3.5 * s0 + 0.25) { p += d * u; q += u * u; } } R.bow = q ? p / q / 4 : 0;
  }
  return R;
}
const meet = (a, b, c, d) => { const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - c[0], vy = d[1] - c[1], det = ux * vy - uy * vx; if (Math.abs(det) < 1e-9) return null; const s = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / det; return [a[0] + s * ux, a[1] + s * uy]; };
/** all four sides pulled onto the edges of the picture, several times with a shorter reach. → { at: corners, sides } */
function pull(I, Q, reach) {
  let S = null; for (let k = 0; k < reach.length; k++) {
    const last = k === reach.length - 1; S = Q.map((a, i) => side(I, a, Q[(i + 1) % 4], reach[k], last)); if (S.some(s => !s)) return null;
    const E = Q.map((a, i) => { const b = Q[(i + 1) % 4], l = S[i].L, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; return [[a[0] + nx * S[i].a, a[1] + ny * S[i].a], [b[0] + nx * S[i].b, b[1] + ny * S[i].b]]; });
    const T = E.map((e, i) => meet(...E[(i + 3) % 4], ...e)); if (T.some(p => !p) || T.some((p, i) => Math.hypot(p[0] - Q[i][0], p[1] - Q[i][1]) > 3.5 * reach[k] + 2)) return null; Q = T;
  } return { at: Q, sides: S };
}
/* corners clockwise on the screen (y down), so that the inside lies to the right */
const clock = Q => { let s = 0; for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[(i + 1) % 4]; s += a[0] * b[1] - a[1] * b[0]; } return s > 0 ? Q : Q.slice().reverse(); };

/* ---------- 3 is it a true sheet? ---------- */
/** small system of equations A x = b, A symmetric; → [x, inverse] */
function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, ...b.map((_, j) => i === j ? 1 : 0), b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; if (Math.abs(M[p][i]) < 1e-14) return null; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let k = i; k <= 2 * n; k++) M[i][k] /= d; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i]; if (f) for (let k = i; k <= 2 * n; k++) M[j][k] -= f * M[i][k]; } } return [M.map(r => r[2 * n]), M.map(r => r.slice(n, 2 * n))]; }
function roll(E, w) { const a = Math.hypot(...w); if (a < 1e-12) return E; const k = w.map(v => v / a), c = Math.cos(a), s = Math.sin(a); return E.map(v => { const x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; }); }
/** The place of the sheet in space from its four sides.
      q: { at: 4 corners in dots from the middle, y up, clockwise; sd: doubt of each side } c: { F: lens in dots, ferr, up, uperr in degrees } kind: 'flat' | 'wall' turn: 0 when the side from corner 0 to 1 is a long one
      free: the ratio of the sides is looked for too
    → { t: middle, E: [along, across, towards the lens], F, chi, z, over: how high the lens is over its plane, sz, so: their doubt in parts, ratio, sr } */
function pose(q, c, kind, turn, form, free) {
  const [l, s] = form, a = (turn ? s : l) / 2, b = (turn ? l : s) / 2, U = c.up, M = [[-a, b], [a, b], [a, -b], [-a, -b]], rays = q.at.map(p => [p[0] / c.F, p[1] / c.F, 1]);
  const lay = N => { const p = rays.map(r => { const k = -dot(r, N); return k > 1e-3 ? r.map(v => v / k) : null; }); if (p.some(v => !v)) return null; const e = [0, 1, 2].map(i => (p[1][i] - p[0][i] + p[2][i] - p[3][i]) / 2), g = [0, 1, 2].map(i => (p[0][i] - p[3][i] + p[1][i] - p[2][i]) / 2), le = Math.hypot(...e), lg = Math.hypot(...g), m = [0, 1, 2].map(i => (p[0][i] + p[1][i] + p[2][i] + p[3][i]) / 4), d1 = Math.hypot(...[0, 1, 2].map(i => p[1][i] - p[0][i])), d2 = Math.hypot(...[0, 1, 2].map(i => p[2][i] - p[3][i])), h1 = Math.hypot(...[0, 1, 2].map(i => p[0][i] - p[3][i])), h2 = Math.hypot(...[0, 1, 2].map(i => p[1][i] - p[2][i])); return { e: e.map(v => v / le), g: g.map(v => v / lg), le, lg, m, bad: sq(Math.log(le / lg * b / a) / 0.08) + sq(dot(e, g) / le / lg / 0.08) + sq(Math.log(d1 / d2) / 0.1) + sq(Math.log(h1 / h2) / 0.1) }; };
  let N = U, L = null; if (kind === 'flat') { L = lay(U); if (!L) return null; } else {
    const A = unit([-U[0] * U[2], -U[1] * U[2], 1 - U[2] * U[2]]), B = cross(U, A), best = [1e9]; for (let d = -84; d <= 84; d += 3) { const y = d * RAD, n = A.map((v, i) => -(v * Math.cos(y) + B[i] * Math.sin(y))), k = lay(n); if (!k) continue; const lean = Math.min(Math.abs(dot(k.e, U)), Math.abs(dot(k.g, U))), bad = k.bad + sq(lean / 0.07); if (bad < best[0]) { best[0] = bad; best[1] = n; best[2] = k; } } if (!best[2]) return null; N = best[1]; L = best[2];
  }
  if (Math.abs(Math.log(L.le / L.lg * b / a)) > 0.7 || Math.abs(dot(L.e, L.g)) > 0.6) return null;
  // e1 between both directions, the third towards the lens
  const g = cross(L.g, N), e1 = unit([0, 1, 2].map(i => L.e[i] + Math.sign(dot(g, L.e)) * g[i])), e2 = Math.sign(dot(cross(N, e1), L.g)) || 1; let E = [e1, cross(N, e1).map(v => v * e2), N], k0 = (2 * a / L.le + 2 * b / L.lg) / 2, t = L.m.map(v => v * k0), lf = 0, lr = 0; const vert = Math.abs(dot(E[0], U)) > Math.abs(dot(E[1], U)) ? 1 : 0;
  const line = q.at.map((p, i) => { const r = q.at[(i + 1) % 4], d = Math.hypot(r[0] - p[0], r[1] - p[1]); return [p, [(r[1] - p[1]) / d, -(r[0] - p[0]) / d]]; }), su = c.uperr * RAD, n = free ? 8 : 7;
  const miss = (E, t, lf, lr) => { const F = c.F * Math.exp(lf), k = Math.exp(lr / 2) , sx = turn ? 1 / k : k, sy = turn ? k : 1 / k, P = M.map(([x, y]) => { const p = [0, 1, 2].map(i => t[i] + E[0][i] * x * sx + E[1][i] * y * sy); return [p[0] / p[2] * F, p[1] / p[2] * F]; }), R = []; for (let i = 0; i < 4; i++) { const [p, m] = line[i], j = (i + 1) % 4; R.push(((P[i][0] - p[0]) * m[0] + (P[i][1] - p[1]) * m[1]) / q.sd[i], ((P[j][0] - p[0]) * m[0] + (P[j][1] - p[1]) * m[1]) / q.sd[i]); } if (kind === 'flat') { const x = cross(E[2], U); R.push(x[0] / su, x[1] / su, x[2] / su); } else R.push(dot(E[2], U) / su, dot(E[vert ? 1 : 0], U) / Math.hypot(su, 2.5 * RAD)); R.push(lf / c.ferr); return R; };
  const move = (x, E, t, lf, lr) => [roll(E, x.slice(0, 3)), [(t[0] / t[2] + x[3]) * t[2] * Math.exp(x[5]), (t[1] / t[2] + x[4]) * t[2] * Math.exp(x[5]), t[2] * Math.exp(x[5])], lf + x[6], lr + (x[7] || 0)];
  let R = miss(E, t, lf, lr), chi = R.reduce((s, v) => s + v * v, 0), mu = 1e-3, inv = null; const J = () => { const D = []; for (let j = 0; j < n; j++) { const x = new Array(n).fill(0); x[j] = 1e-5; const Q = miss(...move(x, E, t, lf, lr)); D.push(Q.map((v, i) => (v - R[i]) / 1e-5)); } return D; };
  for (let it = 0; it < 25; it++) { const D = J(), A = D.map(a => D.map(b => a.reduce((s, v, i) => s + v * b[i], 0))), y = D.map(a => -a.reduce((s, v, i) => s + v * R[i], 0)); let done = true; for (let k = 0; k < 8; k++) { const z = solve(A.map((r, i) => r.map((v, j) => i === j ? v * (1 + mu) + 1e-9 : v)), y); if (!z) return null; const S = move(z[0], E, t, lf, lr); if (!(S[1][2] > 1)) { mu *= 10; continue; } const Q = miss(...S), v = Q.reduce((s, r) => s + r * r, 0); if (v < chi) { done = chi - v < 1e-4 * (1 + chi); [E, t, lf, lr] = S; R = Q; chi = v; mu = Math.max(1e-9, mu / 8); break; } mu *= 8; } if (done) break; }
  { const D = J(), A = D.map(a => D.map(b => a.reduce((s, v, i) => s + v * b[i], 0))); for (let i = 0; i < n; i++) A[i][i] += 1e-9; const z = solve(A, new Array(n).fill(0)); if (!z) return null; inv = z[1]; }
  // doubt of a number made of the unknowns: along its slope
  const doubt = f => { const f0 = f(E, t, lf, lr), g = []; for (let j = 0; j < n; j++) { const x = new Array(n).fill(0); x[j] = 1e-5; g.push((f(...move(x, E, t, lf, lr)) - f0) / 1e-5); } let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += g[i] * inv[i][j] * g[j]; return Math.sqrt(Math.max(0, s)); }, over = (E, t) => -dot(E[2], t);
  return { t, E, F: c.F * Math.exp(lf), kind, turn, chi, z: t[2], over: over(E, t), sz: doubt((E, t) => Math.log(t[2])), so: doubt((E, t) => Math.log(over(E, t))), sf: Math.sqrt(Math.max(0, inv[6][6])), su: Math.sqrt(Math.max(0, [0, 1, 2].reduce((s, i) => s + inv[i][i] - [0, 1, 2].reduce((q, j) => q + E[2][i] * inv[i][j] * E[2][j], 0), 0)) / 2) / RAD, ratio: l / s * Math.exp(lr), sr: free ? Math.sqrt(Math.max(0, inv[7][7])) : 0, off: Math.acos(clamp(kind === 'flat' ? dot(E[2], U) : Math.sqrt(1 - sq(dot(E[2], U))), -1, 1)) / RAD };
}
/** the best way to see four sides as a sheet: lying or hanging, the long side here or there */
function best(q, c, form) { let b = null; for (const kind of ['flat', 'wall']) for (const turn of [0, 1]) { const p = pose(q, c, kind, turn, form); if (p && (!b || p.chi < b.chi)) b = p; } return b; }

/* what the nets said about a place of the photo */
const ON = l => FLOOR[l] ? 'floor' : l === 0 || l === 22 || l === 100 ? 'wall' : l === 15 || l === 33 || l === 64 || l === 56 || l === 45 || l === 70 || l === 73 || l === 7 || l === 57 || l === 44 || l === 10 || l === 23 || l === 97 || l === 99 || l === 131 ? 'table' : l === 8 || l === 63 || l === 18 ? 'window' : l === 14 || l === 58 ? 'door' : CEIL[l] ? 'ceiling' : 'other';
const frame = a => { const up = a.up ? unit(a.up) : null, S = a.S, f = a.f || 0.77; return { S, c: { F: f * S, ferr: a.f ? Math.max(0.004, a.ferr || 0.015) : 0.13, up: up || unit([0, Math.cos(8 * RAD), Math.sin(8 * RAD)]), uperr: up ? Math.max(0.3, a.uperr || 2) : 14, sure: !!up } }; };

/* ---------- the two questions ---------- */
/** S: the longer side of the full photo in dots; w, h: of the small copy. → { list: [{ at: corners in parts of the photo, life, chi }] } */
export function seek(a) {
  const { data, w, h } = a, n = w * h, T = new Uint8Array(n), M = new Uint8Array(n), { c } = frame(a), k = a.S / Math.max(w, h), t0 = performance.now();
  // the darkest of the three colours: white paper is bright in all three, wood, brick and cloth are not. Softened a little against the noise
  for (let i = 0, j = 0; i < n; i++, j += 4) T[i] = Math.min(data[j], data[j + 1], data[j + 2]);
  for (let y = 0; y < h; y++) { const u = Math.max(0, y - 1) * w, m = y * w, d = Math.min(h - 1, y + 1) * w; for (let x = 0; x < w; x++) { const l = Math.max(0, x - 1), r = Math.min(w - 1, x + 1); M[m + x] = (T[u + l] + T[u + r] + T[d + l] + T[d + r] + 2 * (T[u + x] + T[d + x] + T[m + l] + T[m + r]) + 4 * T[m + x] + 8) >> 4; } }
  // a second time with every edge drawn dark: so a sheet that touches a patch of sun or another light thing is an island too
  for (let y = 0; y < h; y++) for (let x = 0, m = y * w; x < w; x++, m++) T[m] = Math.max(0, M[m] - 2 * Math.max(x > 0 && x < w - 1 ? Math.abs(M[m + 1] - M[m - 1]) : 0, y > 0 && y < h - 1 ? Math.abs(M[m + w] - M[m - w]) : 0));
  const L = [...islands(M, w, h, 150, 0.14 * n).map(s => ({ ...s, M })), ...islands(T, w, h, 120, 0.14 * n).map(s => ({ ...s, M: T, cut: 1 }))], mark = new Uint16Array(n), Q = new Int32Array(n), out = [], why = a.tell ? [] : null, I = { data, w, h }, t1 = performance.now(); let id = 0;
  for (const s of L) {
    const no = r => { if (why) why.push([r, s.p % w / w, (s.p / w | 0) / h, s.life]); }; if (id > 65000) break; const e = island(s.M, w, h, s.p, s.t, mark, ++id, Q), H = size(e.hull); if (e.n < 0.8 * H) { no('hollow'); continue; } const q0 = four(e.hull); if (!q0) { no('four'); continue; }
    const q = clock(q0), A = size(q); if (e.n < 0.76 * A || H < 0.84 * A) { no('loose'); continue; } const D = q.map((p, i) => Math.hypot(q[(i + 1) % 4][0] - p[0], q[(i + 1) % 4][1] - p[1])); if (Math.min(...D) < 7 || Math.max(...D) > 14 * Math.min(...D)) { no('thin'); continue; }
    if (q.some(p => p[0] < 1 || p[1] < 1 || p[0] > w - 1 || p[1] > h - 1)) { no('rim'); continue; }
    const r = Math.min(...D), z = pull(I, q, [clamp(r * 0.16, 2.2, 6) + (s.cut ? 1.3 : 0), clamp(r * 0.12, 2, 4)]); if (!z) { no('sides'); continue; } const E = z.sides; if (E.some(v => v.seen < 0.5)) { no('seen'); continue; }
    const g = { at: z.at.map(p => [(p[0] - w / 2) * k, (h / 2 - p[1]) * k]), sd: E.map((v, i) => Math.hypot(v.sd * k, 0.35 * k, 0.012 * D[i] * k)) }, p = best(g, c, A4), pl = a.letter ? best(g, c, LETTER) : null, chi = Math.min(p ? p.chi : 1e9, pl ? pl.chi : 1e9); if (!(chi < 45)) { no('shape ' + chi.toFixed(0)); continue; }
    if (out.some(o => { const d = Math.max(...o.q.map((p, i) => Math.min(...z.at.map(v => Math.hypot(v[0] - p[0], v[1] - p[1]))))); return d < 0.12 * r + 2; })) continue; out.push({ q: z.at, at: z.at.map(p => [p[0] / w, p[1] / h]), life: s.life, chi });
  }
  out.sort((p, q) => p.chi - q.chi); return { list: out.slice(0, 14).map(({ q, ...o }) => o), islands: L.length, why, time: [t1 - t0, performance.now() - t1] };
}

/** One place with all its dots. part: { data, x, y, w, h }: a piece of the full photo (W × H dots) whose top left corner is x, y */
function look(a, o, part, forms) {
  const { S, c } = frame(a), W = a.W, H = a.H, Q = o.at.map(p => [p[0] * W - part.x, p[1] * H - part.y]), D = Q.map((p, i) => Math.hypot(Q[(i + 1) % 4][0] - p[0], Q[(i + 1) % 4][1] - p[1])), r = Math.min(...D), k = a.k || 1, r0 = clamp(1.5 * k + 0.03 * r, 3, 0.2 * r + 2), z = pull(part, Q, [Math.max(3, r0), Math.max(3, r0 * 0.6), clamp(r0 * 0.5, 3, 7)]); if (!z) return { no: 'sides' };
  const E = z.sides, at = z.at.map(p => [p[0] + part.x - W / 2, H / 2 - p[1] - part.y]), g = { at, sd: E.map((v, i) => Math.hypot(v.sd, 0.12, 0.01 * D[i])) }, f = {}; f.seen = Math.min(...E.map(v => v.seen)); f.rms = Math.max(...E.map((v, i) => Math.max(0, v.rms - 0.25) / D[i])); f.bow = Math.max(...E.map((v, i) => Math.abs(v.bow) / D[i])); f.wide = med(E.map(v => v.wide)); f.soft = Math.max(...E.map(v => Math.max(0, v.wide - 2.2))) / r;
  /* the light on it and around it, in the sheet's own axes: u along 0 → 1, v along 1 → 2 */
  const P = z.at, o3 = [0, 0, 0], m3 = [P[0][0] - P[1][0] + P[2][0] - P[3][0], P[0][1] - P[1][1] + P[2][1] - P[3][1]], a1 = P[1][0] - P[2][0], a2 = P[3][0] - P[2][0], b1 = P[1][1] - P[2][1], b2 = P[3][1] - P[2][1], de = a1 * b2 - a2 * b1, g1 = (m3[0] * b2 - a2 * m3[1]) / de, g2 = (a1 * m3[1] - m3[0] * b1) / de, h11 = P[1][0] - P[0][0] + g1 * P[1][0], h12 = P[3][0] - P[0][0] + g2 * P[3][0], h21 = P[1][1] - P[0][1] + g1 * P[1][1], h22 = P[3][1] - P[0][1] + g2 * P[3][1], put = (u, v) => { const d = 1 + g1 * u + g2 * v; return [(P[0][0] + h11 * u + h12 * v) / d, (P[0][1] + h21 * u + h22 * v) / d]; };
  const cell = (u0, u1, v0, v1) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const [x, y] = put(u0 + (u1 - u0) * (i + 0.5) / 5, v0 + (v1 - v0) * (j + 0.5) / 5); if (x < 0 || y < 0 || x >= part.w || y >= part.h) continue; pick(part, x, y, o3); n++; for (let q = 0; q < 3; q++) s[q] += o3[q]; } return n > 12 ? s.map(v => v / n) : null; }, lum = p => 0.25 * p[0] + 0.6 * p[1] + 0.15 * p[2];
  const In = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const p = cell(0.07 + 0.86 * i / 7, 0.07 + 0.86 * (i + 1) / 7, 0.07 + 0.86 * j / 7, 0.07 + 0.86 * (j + 1) / 7); if (p) In.push([(i - 3) / 3, (j - 3) / 3, p]); } if (In.length < 40) return { no: 'cut' };
  /* even: next to each other the light is the same nearly everywhere. The edge of a shadow may run across, print and pictures may not */
  const LL = []; for (let i = 0; i < 7; i++) LL.push([]); In.forEach(([x, y, p]) => { LL[Math.round(x * 3) + 3][Math.round(y * 3) + 3] = Math.log(lum(p) + 0.002); });
  const J = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { if (i < 6) J.push(Math.abs(LL[i][j] - LL[i + 1][j])); if (j < 6) J.push(Math.abs(LL[i][j] - LL[i][j + 1])); } const jump = J.filter(v => v === v).sort((p, q) => p - q), all7 = LL.flat().filter(v => v === v).sort((p, q) => p - q); f.even = jump[jump.length * 0.6 | 0]; f.spots = jump.filter(v => v > 0.06).length / jump.length; f.range = all7[all7.length * 0.9 | 0] - all7[all7.length * 0.1 | 0];
  /* against what is around, each place with its own neighbour inside: 7 places on every side, near the edge and farther out */
  const inn = [0, 1, 2].map(q => med(In.map(p => p[2][q]))), N = [], X = [], out = []; for (let i = 0; i < 4; i++) { const n = []; for (let j = 0; j < 7; j++) { const s0 = 0.04 + 0.92 * j / 7, s1 = 0.04 + 0.92 * (j + 1) / 7, C = (d0, d1) => i === 0 ? cell(s0, s1, -d1, -d0) : i === 1 ? cell(1 + d0, 1 + d1, s0, s1) : i === 2 ? cell(s0, s1, 1 + d0, 1 + d1) : cell(-d1, -d0, s0, s1), e = Math.max(0.05, 2.5 * E[i].wide / D[(i + 1) % 4]), a = C(-e - 0.1, -e), p = C(e, e + 0.1), q = C(e + 0.1, e + 0.28); if (!a) continue; for (const [z, L] of [[p, n], [q, X]]) if (z) { L.push(lum(a) / (lum(z) + 0.002)); out.push([a, z]); } } if (n.length < 5) return { no: 'cut' }; N.push(med(n)); }
  f.step = Math.min(...N); f.step2 = med(X); f.lit = out.filter(([a, z]) => lum(z) > 0.88 * lum(a)).length / out.length; /* how much of what is around is as bright as the sheet itself */ f.white = Math.min(...[0, 1, 2].map(q => med(out.map(([a, z]) => a[q] / (z[q] + 0.002))))); /* brighter than the ground in every colour */ const li = lum(inn); f.li = li; f.around = [0, 1, 2].map(q => med(out.map(([, z]) => z[q])));  const sat = p => 1 - Math.min(...p) / Math.max(...p, 1e-4), tint = (p, q) => Math.max(...[0, 1, 2].map(i => Math.log((p[i] + 1e-3) / (q[i] + 1e-3)))) - Math.min(...[0, 1, 2].map(i => Math.log((p[i] + 1e-3) / (q[i] + 1e-3)))); f.sat = sat(inn); f.satOut = sat(f.around); f.tint = a.light ? tint(inn, a.light) : 0;
  /* names and distances of the nets */ const mid = put(0.5, 0.5).map((v, i) => (v + (i ? part.y : part.x)) / (i ? H : W)); f.mid = mid; if (a.lab) { const LW = 512, at = (u, v) => a.lab[clamp(v * LW | 0, 0, LW - 1) * LW + clamp(u * LW | 0, 0, LW - 1)], N = {}, I = {}; let n = 0, nn = 0; for (let i = 0; i < 48; i++) for (const d of [0.12, 0.25, 0.4]) { const s = (i % 12 + 0.5) / 12, e = i / 12 | 0, p = put(...(e === 0 ? [s, -d] : e === 1 ? [1 + d, s] : e === 2 ? [s, 1 + d] : [-d, s])), u = (p[0] + part.x) / W, v = (p[1] + part.y) / H; if (u < 0 || v < 0 || u > 1 || v > 1) continue; const k = ON(at(u, v)); N[k] = (N[k] || 0) + 1; n++; } for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const p = put((i + 0.5) / 6, (j + 0.5) / 6), k = ON(at((p[0] + part.x) / W, (p[1] + part.y) / H)); I[k] = (I[k] || 0) + 1; nn++; } f.ring = {}; for (const k in N) f.ring[k] = N[k] / n; f.self = {}; for (const k in I) f.self[k] = I[k] / nn; }
  if (a.dep) { const x = clamp(mid[0] * a.dw | 0, 0, a.dw - 1), y = clamp(mid[1] * a.dh | 0, 0, a.dh - 1), L = []; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < a.dw && Y < a.dh) L.push(a.dep[Y * a.dw + X] * 100); } f.net = med(L); }
  const fits = []; for (const form of forms) for (const kind of ['flat', 'wall']) for (const turn of [0, 1]) { const p = pose(g, c, kind, turn, form); if (p) fits.push({ ...p, form }); } fits.sort((p, q) => p.chi - q.chi); if (!fits.length) return { no: 'pose', f }; const b = fits[0], fr = pose(g, c, b.kind, b.turn, b.form, true); f.ratio = fr ? fr.ratio : b.form[0] / b.form[1]; f.sr = fr ? fr.sr : 1; f.want = b.form[0] / b.form[1]; f.next = (fits.find(p => p.kind !== b.kind) || { chi: 1e3 }).chi;
  return { f, b, fits, at: z.at.map(p => [(p[0] + part.x) / W, (p[1] + part.y) / H]), px: [Math.max(D[0], D[2]), Math.max(D[1], D[3])], S };
}
/** how much one may believe it, 0 … 1; and what it lies on */
function weigh(a, r) {
  const { f, b } = r, L = [], soft = (v, a, b) => clamp((v - a) / (b - a), 0, 1), bad = (name, v) => { if (v > 0) L.push([name, v]); }, ring = f.ring || {}, on = b.kind === 'wall' ? 'wall' : null; let where = on || '?';
  bad('shape', soft(b.chi, 8, 26)); bad('ratio', soft(Math.abs(Math.log(f.ratio / f.want)) / Math.hypot(f.sr, 0.012), 2, 4.5)); bad('blind', soft(f.sr, 0.05, 0.11)); // could a square or a door look the same from here?
  bad('seen', soft(0.8 - f.seen, 0, 0.3)); bad('rough', soft(f.rms, 0.008, 0.025)); bad('bow', soft(f.bow, 0.012, 0.035)); bad('soft', soft(f.soft, 0.02, 0.08)); bad('uneven', soft(f.even, 0.03, 0.07)); bad('spots', soft(f.spots, 0.24, 0.45)); bad('range', soft(f.range, 0.7, 1.1));
  bad('faint', soft(1.28 - f.step, 0, 0.3)); bad('faint2', soft(1.36 - f.step2, 0, 0.25)); bad('lit', soft(f.lit, 0.08, 0.25)); bad('white', soft(1.15 - f.white, 0, 0.2)); bad('colour', soft(f.sat - Math.max(0.35, 0.8 * f.satOut), 0, 0.2)); bad('dark', soft(0.07 - f.li, 0, 0.05));
  if (b.kind === 'flat') { const h = b.over, eye = a.eye && a.eye.cm; if (f.ring) { const fl = ring.floor || 0, ta = ring.table || 0; where = fl > 0.6 ? 'floor' : ta > 0.5 ? 'table' : '?'; if (where === '?') bad('place', 0.6 + 0.4 * soft((ring.window || 0) + (ring.ceiling || 0) + (ring.door || 0), 0.1, 0.5)); if (where === 'floor') bad('high', eye ? soft(Math.abs(Math.log(h / eye)), 0.1, 0.25) : Math.max(soft(100 - h, 0, 25), soft(h - 185, 0, 40))); else bad('high', Math.max(soft(20 - h, 0, 15), soft(h - (eye ? eye - 15 : 150), 0, 40))); } else if (eye && Math.abs(Math.log(h / eye)) < 0.12) where = 'floor'; else { where = h > 128 && h < 178 && !eye ? 'floor' : '?'; bad('high', Math.max(soft(35 - h, 0, 20), soft(h - 185, 0, 30))); } }
  else { bad('place', soft(0.75 - (ring.wall || 0), 0, 0.3)); bad('window', soft((ring.window || 0) + (f.self && f.self.window || 0), 0.05, 0.4)); if (!f.net) bad('size', 0.7); }
  if (f.net) bad('size', soft(Math.abs(Math.log(f.net / b.z)), 0.2, 0.32)); /* A5 and A3 have the same shape: 0.35 off */ else if (!a.blind) bad('alone', 0.35); /* a note pad has the same shape: only distances or names tell it from a sheet */ if (!a.up) bad('up', 0.2);
  return { sure: L.reduce((s, q) => s * (1 - q[1]), 1), L, where };
}
export function judge(a) {
  const forms = a.letter ? [LETTER, A4] : [A4], all = []; a.list.forEach((o, i) => { if (!a.parts[i]) return; const r = look(a, o, a.parts[i], forms); if (r.no) { all.push({ no: r.no, at: o.at, sure: 0 }); return; } all.push({ ...r, ...weigh(a, r) }); });
  all.sort((p, q) => q.sure - p.sure); const b = all[0], two = all[1], tell = a.tell ? all.map(({ fits, ...q }) => q) : undefined; if (!b || b.sure < (a.least ?? 0.35)) return { sheet: null, tell };
  // several that look like a sheet: tiles, papers, frames in a row. One pile of paper is no better than another, but the size must be the same
  if (two && two.sure > 0.35) { const far = Math.abs(Math.log(two.b.z / b.b.z * b.f.net / two.f.net || 1)); if (all.filter(q => q.sure > 0.2).length > 2 || far > 0.15) return { sheet: null, tell, many: true }; }
  const p = b.b, len = i => (i % 2 ? 1 : 0) === p.turn ? p.form[0] : p.form[1], h = p.over, floor = b.where === 'floor', err = Math.hypot(p.kind === 'flat' ? p.so : p.sz, 0.006) ;
  return { tell, sheet: { at: b.at, known: b.at.map((q, i) => ({ a: q, b: b.at[(i + 1) % 4], cm: len(i), err: 0.1, why: 'sheet' })), on: b.where, form: p.form === A4 ? 'a4' : 'letter', eye: floor ? { cm: h, err: Math.max(0.5, h * err) } : null, over: h, dist: Math.hypot(...p.t), z: p.z, mid: b.f.mid, err, errd: Math.hypot(p.sz, 0.006), sure: b.sure, f: p.sf < 0.03 ? p.F / b.S : 0, sf: p.sf, up: p.kind === 'flat' ? p.E[2] : null, uperr: p.su, px: b.px } };
}
export const jobs = { seek, judge }, answer = (name, args) => jobs[name](args);
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = e => { const { id, name, args } = e.data; try { self.postMessage({ id, out: answer(name, args) }); } catch (x) { self.postMessage({ id, error: String(x && x.message || x) }); } }; self.postMessage({ up: true }); }

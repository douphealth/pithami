/* Shared by the four extras: room helpers, matrices, and the camera solver for one photo.
   Plan: centimetres, x to the right, y down the page, walls clockwise, r in degrees (0 = back to the top, faces +y).
   In 3D: X = x, Z = y, Y = height above the floor. */
export const RAD = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const FONT = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif';
export const TAPE = '#FFCE1F', INK = '#16130A';

/* ---- the room ---- */
export function signedArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
export function bounds(p) { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of p) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; }
export function inside(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
/* t = along the wall, n = into the room */
export function walls(p) { return p.map((a, i) => { const b = p[(i + 1) % p.length], len = dist(a, b) || 1e-6, t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; return { i, a, b, len, t, n: [-t[1], t[0]] }; }); }
export const onWall = (w, at, off = 0) => [w.a[0] + w.t[0] * at + w.n[0] * off, w.a[1] + w.t[1] * at + w.n[1] * off];
export const facing = n => (Math.round(Math.atan2(-n[0], n[1]) / RAD * 100) / 100 + 360) % 360;
export function toWorld(it, lx, ly) { const c = Math.cos(it.r * RAD), s = Math.sin(it.r * RAD); return [it.x + lx * c - ly * s, it.y + lx * s + ly * c]; }
export function toLocal(it, x, y) { const c = Math.cos(it.r * RAD), s = Math.sin(it.r * RAD), dx = x - it.x, dy = y - it.y; return [dx * c + dy * s, -dx * s + dy * c]; }
export const corners = q => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => toWorld(q, a * q.w / 2, b * q.d / 2));
/* how deep two turned rectangles run into each other, 0 when apart */
export function overlap(a, b) {
  const A = corners(a), B = corners(b); let min = 1e9;
  for (const q of [a, b]) for (const k of [0, 90]) {
    const c = Math.cos((q.r + k) * RAD), s = Math.sin((q.r + k) * RAD), v = P => P.map(([x, y]) => x * c + y * s), p = v(A), o = v(B);
    const d = Math.min(Math.max(...p), Math.max(...o)) - Math.max(Math.min(...p), Math.min(...o)); if (d <= 1e-6) return 0; min = Math.min(min, d);
  }
  return min;
}
export const FLAT = k => k === 'rug';
export const isWindow = o => o.kind === 'window' || o.kind === 'balcony';
/* what really stands on the floor: a corner sofa is two rectangles */
export function parts(it) {
  if (it.kind !== 'corner') return [{ x: it.x, y: it.y, w: it.w, d: it.d, r: it.r }];
  const m = Math.min(95, it.d * 0.6), c = Math.min(95, it.w * 0.42), s = it.flip ? -1 : 1, a = toWorld(it, 0, -it.d / 2 + m / 2), b = toWorld(it, s * (it.w / 2 - c / 2), m / 2);
  return [{ x: a[0], y: a[1], w: it.w, d: m, r: it.r }, { x: b[0], y: b[1], w: c, d: it.d - m, r: it.r }];
}
/* chairs around a table, only when the plan has them (item.seats) */
export function chairs(it) {
  const n = it.seats || 0, out = []; if (!n || (it.kind !== 'dining' && it.kind !== 'round')) return out;
  if (it.kind === 'round') { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; out.push({ x: Math.sin(a) * (it.w / 2 + 12), y: Math.cos(a) * (it.d / 2 + 12), r: 180 - a / RAD }); } return out; }
  const ends = n > 2 * Math.max(1, Math.floor(it.w / 55)) ? 1 : 0, L = Math.max(0, n - 2 * ends), a = Math.ceil(L / 2), b = L - a; // the same rule as js/catalog.js, so that plan and 3D agree
  const put = (c, y, r) => { for (let i = 0; i < c; i++) out.push({ x: it.w * ((i + 0.5) / c - 0.5), y, r }); };
  put(a, it.d / 2 + 12, 180); put(b, -it.d / 2 - 12, 0); if (ends) out.push({ x: it.w / 2 + 12, y: 0, r: 90 }, { x: -it.w / 2 - 12, y: 0, r: 270 });
  return out;
}
const TALL = { sofa: 80, corner: 80, armchair: 80, pouf: 42, coffee: 38, tv: 48, bookcase: 200, sideboard: 78, console: 80, dining: 75, round: 75, bench: 45, bed: 105, single: 95, crib: 90, night: 52, wardrobe: 220, dresser: 85, mirror: 170, desk: 74, shelf: 90, piano: 115, fridge: 185, lamp: 155, plant: 140, rug: 1, shoes: 105, coat: 180, bath: 58, shower: 200, chair: 82 };
const num = (v, d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
/* a safe copy: nothing the app saves may break the drawing */
export function clean(room) {
  const r = room || {}; let poly = Array.isArray(r.poly) ? r.poly.map(p => [num(p[0], 0), num(p[1], 0)]) : []; if (poly.length < 3) poly = [[0, 0], [420, 0], [420, 340], [0, 340]];
  const h = clamp(num(r.h, 270), 180, 600), ws = walls(poly);
  const openings = (r.openings || []).filter(o => o && ws[o.wall]).map(o => { const door = o.kind === 'door' || o.kind === 'opening', len = ws[o.wall].len, w = clamp(num(o.w, 80), 20, len); return { ...o, w, at: clamp(num(o.at, 0), 0, len - w), sill: door || o.kind === 'balcony' ? 0 : clamp(num(o.sill, 90), 0, h - 30), h: clamp(num(o.h, door ? 205 : 130), 20, h) }; });
  const items = (r.items || []).filter(i => i && i.kind).map(i => ({ ...i, x: num(i.x, 0), y: num(i.y, 0), r: num(i.r, 0), w: clamp(num(i.w, 80), 5, 900), d: clamp(num(i.d, 60), 3, 900), h: clamp(num(i.h, TALL[i.kind] || 80), 1, 400) }));
  return { ...r, poly, h, openings, items, fixed: r.fixed || [] };
}
/* cuts a clockwise plan into triangles */
export function triangulate(poly) {
  const v = poly.map((p, i) => i), out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let g = 0;
  while (v.length > 3 && g++ < 500) {
    let cut = false;
    for (let i = 0; i < v.length; i++) {
      const a = poly[v[(i + v.length - 1) % v.length]], b = poly[v[i]], c = poly[v[(i + 1) % v.length]]; if (cr(a, b, c) <= 1e-6) continue;
      if (v.some(j => { const p = poly[j]; return p !== a && p !== b && p !== c && cr(a, b, p) >= -1e-9 && cr(b, c, p) >= -1e-9 && cr(c, a, p) >= -1e-9; })) continue;
      out.push([a, b, c]); v.splice(i, 1); cut = true; break;
    }
    if (!cut) v.splice(0, 1);
  }
  if (v.length === 3) out.push(v.map(j => poly[j])); return out;
}
/* is this spot on the floor free for a person of radius r */
export function free(room, x, y, r = 16) {
  if (!inside(room.poly, x, y)) return false;
  for (const w of walls(room.poly)) { const s = clamp((x - w.a[0]) * w.t[0] + (y - w.a[1]) * w.t[1], 0, w.len); if (Math.hypot(x - w.a[0] - w.t[0] * s, y - w.a[1] - w.t[1] * s) < r) return false; }
  return !room.items.some(it => !FLAT(it.kind) && parts(it).some(q => { const l = toLocal(q, x, y); return Math.abs(l[0]) < q.w / 2 + r && Math.abs(l[1]) < q.d / 2 + r; }));
}

/* ---- matrices, column order as WebGL wants them ---- */
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
export function persp(f, asp, n, r) { const t = 1 / Math.tan(f / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); }
export function look(e, c, up = [0, 1, 0]) { const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); }
export function inv4(m) {
  const A = Array.from({ length: 4 }, (_, i) => [m[i], m[4 + i], m[8 + i], m[12 + i], +(i === 0), +(i === 1), +(i === 2), +(i === 3)]), r = new Float64Array(16);
  for (let c = 0; c < 4; c++) { let p = c; for (let i = c + 1; i < 4; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; [A[c], A[p]] = [A[p], A[c]]; const k = A[c][c]; for (let j = 0; j < 8; j++) A[c][j] /= k; for (let i = 0; i < 4; i++) if (i !== c) { const q = A[i][c]; for (let j = 0; j < 8; j++) A[i][j] -= q * A[c][j]; } }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = A[i][4 + j]; return r;
}
/* a line from the eye through a dot of the picture; x and y from -1 to 1 */
export function rayFrom(M, x, y) { const I = inv4(M), at = z => { const w = I[3] * x + I[7] * y + I[11] * z + I[15]; return [0, 1, 2].map(i => (I[i] * x + I[4 + i] * y + I[8 + i] * z + I[12 + i]) / w); }, a = at(-1); return { o: a, d: norm(sub(at(1), a)) }; }
export function project(M, x, y, z) { const w = M[3] * x + M[7] * y + M[11] * z + M[15]; return [(M[0] * x + M[4] * y + M[8] * z + M[12]) / w, (M[1] * x + M[5] * y + M[9] * z + M[13]) / w, w]; }
/* first piece the line meets */
export function pick(ray, items, hit) {
  let best = null, bt = 1e9;
  for (const it of items) for (const q of parts(it)) {
    const c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD), L = v => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], o = L([ray.o[0] - q.x, ray.o[1], ray.o[2] - q.y]), d = L(ray.d), B = [[-q.w / 2, q.w / 2], [0, Math.max(6, it.h)], [-q.d / 2, q.d / 2]];
    let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { let u = (B[i][0] - o[i]) / d[i], v = (B[i][1] - o[i]) / d[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
    if (t0 < t1) { const t = t0 + (FLAT(it.kind) ? 200 : 0); if (t < bt) { bt = t; best = it; } }
  }
  if (hit) hit.t = bt; return best;
}

/* ---- one photo of one wall whose size is known: where did the camera stand? ----
   After the maths of the present app (measure.js), with the wall's size fixed instead of searched. */
export function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-14) return null; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; if (k) for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; } } return M.map((r, i) => r[n] / r[i]); }
export function homography(src, dst) { const A = [], b = []; src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }); const h = solve(A, b); return h && [...h, 1]; }
export const warp = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
const rot = r => { const t = Math.hypot(...r); if (t < 1e-9) return [1, -r[2], r[1], r[2], 1, -r[0], -r[1], r[0], 1]; const [x, y, z] = r.map(v => v / t), c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
const unrot = R => { const c = clamp((R[0] + R[4] + R[8] - 1) / 2, -1, 1), t = Math.acos(c); if (t < 1e-6) return [0, 0, 0]; const k = t / (2 * Math.sin(t)); return [(R[7] - R[5]) * k, (R[2] - R[6]) * k, (R[3] - R[1]) * k]; };
/* dots: bottom left, bottom right, top right, top left, in picture dots; size [w, h] of the wall in cm; img [W, H].
   f: focal length in picture dots when the photo tells it. Returns the camera in wall coordinates (X along, Y up, Z into the room). */
export function solveCamera(dots, size, img, f) {
  const [IW, IH] = img, S = Math.max(IW, IH), P = dots.map(p => [(p[0] - IW / 2) / S, (IH / 2 - p[1]) / S]), [W, H] = size, Q = [[0, 0], [W, 0], [W, H], [0, H]], h = homography(Q, P); if (!h) return null;
  const f0 = f ? f / S : 0.74, sf = f ? 0.05 : 0.22, sg = 0.0014, h1 = [h[0], h[3], h[6]], h2 = [h[1], h[4], h[7]], h3 = [h[2], h[5], h[8]]; let f1 = f0;
  if (!f) { const q = -(h1[0] * h2[0] + h1[1] * h2[1]) / (h1[2] * h2[2]); if (q > 0.2 && q < 3) f1 = Math.exp((Math.log(Math.sqrt(q)) + Math.log(f0)) / 2); }
  const un = v => [v[0] / f1, v[1] / f1, -v[2]], a = un(h1), b = un(h2), c = un(h3), k = (c[2] < 0 ? 1 : -1) * 2 / (Math.hypot(...a) + Math.hypot(...b)), r1 = norm(a.map(v => v * k)), r3 = norm(cross(r1, b.map(v => v * k))), r2 = cross(r3, r1);
  let x = [Math.log(f1), ...unrot([r1[0], r2[0], r3[0], r1[1], r2[1], r3[1], r1[2], r2[2], r3[2]]), c[0] * k / 100, c[1] * k / 100, c[2] * k / 100];
  const err = x => { const g = Math.exp(x[0]), R = rot([x[1], x[2], x[3]]), r = []; Q.forEach(([X, Y], i) => { const p = [R[0] * X + R[1] * Y + x[4] * 100, R[3] * X + R[4] * Y + x[5] * 100, R[6] * X + R[7] * Y + x[6] * 100]; r.push((-g * p[0] / p[2] - P[i][0]) / sg, (-g * p[1] / p[2] - P[i][1]) / sg); }); r.push((x[0] - Math.log(f0)) / sf); return r; };
  let r = err(x), E = r.reduce((s, v) => s + v * v, 0), mu = 1e-3;
  for (let it = 0; it < 60; it++) {
    const J = x.map((v, j) => { const e = 1e-6 * Math.max(1, Math.abs(v)), y = x.slice(); y[j] += e; return err(y).map((u, i) => (u - r[i]) / e); }), N = J.map(p => J.map(q => p.reduce((s, v, i) => s + v * q[i], 0))), g = J.map(p => -p.reduce((s, v, i) => s + v * r[i], 0)); let ok = false;
    for (let q = 0; q < 10; q++) { const d = solve(N.map((row, i) => row.map((v, j) => (i === j ? v * (1 + mu) + 1e-12 : v))), g); if (!d) break; const y = x.map((v, i) => v + d[i]), s = err(y), e = s.reduce((p, v) => p + v * v, 0); if (e < E) { ok = E - e > 1e-10; x = y; r = s; E = e; mu = Math.max(1e-9, mu / 5); break; } mu *= 4; }
    if (!ok) break;
  }
  const R = rot([x[1], x[2], x[3]]), T = [x[4] * 100, x[5] * 100, x[6] * 100], eye = [0, 1, 2].map(i => -(R[i] * T[0] + R[3 + i] * T[1] + R[6 + i] * T[2])), off = Math.sqrt(r.slice(0, 8).reduce((s, v) => s + v * v, 0) / 4) * sg * S;
  return Number.isFinite(E) && eye[2] > 20 ? { f: Math.exp(x[0]) * S, R, T, eye, off } : null;
}
/* that camera as matrices for the whole room; w = the wall in the photo */
export function photoMatrix(cam, w, img, near = 12, far = 3000) {
  const [IW, IH] = img, R = cam.R, X = [w.t[0], 0, w.t[1]], Y = [0, 1, 0], Z = [w.n[0], 0, w.n[1]], row = i => [0, 1, 2].map(k => R[i * 3] * X[k] + R[i * 3 + 1] * Y[k] + R[i * 3 + 2] * Z[k]), A = [row(0), row(1), row(2)], o = [w.a[0], 0, w.a[1]], t = A.map((q, i) => cam.T[i] - dot(q, o));
  const V = new Float32Array([A[0][0], A[1][0], A[2][0], 0, A[0][1], A[1][1], A[2][1], 0, A[0][2], A[1][2], A[2][2], 0, t[0], t[1], t[2], 1]);
  const P = new Float32Array([2 * cam.f / IW, 0, 0, 0, 0, 2 * cam.f / IH, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  return { M: mul(P, V), eye: [w.a[0] + w.t[0] * cam.eye[0] + w.n[0] * cam.eye[2], cam.eye[1], w.a[1] + w.t[1] * cam.eye[0] + w.n[1] * cam.eye[2]] };
}
/* words: a function (key, values) or a plain table; the key itself when the word is missing */
export const wording = w => (k, v) => { let s = typeof w === 'function' ? w(k, v) : w && w[k]; if (typeof s === 'function') s = s(v); if (s === undefined || s === null) s = k; return String(s).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] !== undefined ? v[n] : m)); };
/* the shortest turn from one angle to another; a piece that looks the same from both sides never makes a pointless half turn */
const EVEN = new Set(['rug', 'coffee', 'dining', 'round', 'pouf', 'bench', 'island', 'plant', 'lamp']);
export const spin = (kind, a, b) => { const d = (((b - a) % 360) + 540) % 360 - 180; return EVEN.has(kind) && Math.abs(d) > 90 ? d - 180 * Math.sign(d) : d; };
/* do two lines cross; how far is a point from a line */
export const crossing = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
export const away = (p, [a, b]) => { const x = b[0] - a[0], y = b[1] - a[1], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
/* the look of the extras, fetched with the first one */
let sheet; export const css = () => sheet || (sheet = new Promise(r => { const l = el('link', '', { rel: 'stylesheet', href: new URL('../../extras.css', import.meta.url).href, on: { load: r, error: r } }); document.head.append(l); }));
export const el = (tag, cls, props) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k in props || {}) if (k === 'on') for (const n in props.on) e.addEventListener(n, props.on[n]); else if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); return e; };

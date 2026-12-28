// The room from pictures taken while turning round.
// Every picture is a map of names (wall, floor, ceiling, door, bed …) with a known direction.
// Where the ceiling ends and where the floor ends says how far each wall is; all these edges
// together give the outline, the height, and (through the person's height, the doors, the
// phone's own tracking or one measured wall) the size.
// World: x right, y ahead, z up. Bearings clockwise from y. Lengths in cm. No page, no network: runs in a worker and in tests.

const RAD = Math.PI / 180, TAU = 2 * Math.PI;
export const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const med = (L, k = v => v) => { const a = L.map(k).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };

// ---- names (ADE20K, 150 of them) in the groups the room needs
const set = (...n) => { const a = new Uint8Array(256); for (const i of n) a[i] = 1; return a; };
export const CEIL = set(5), HANG = set(36, 82, 85, 139, 134), FLOOR = set(3, 28, 6, 11, 13, 29, 52);
export const WALLISH = set(0, 1, 2, 4, 8, 14, 18, 22, 25, 27, 42, 43, 58, 63, 89, 100, 123, 130, 134, 143, 144, 145, 146, 147, 148, 149);
export const TALL = set(10, 24, 35, 44, 49, 50, 55, 62, 99);         // stands before the wall, up to the ceiling perhaps
export const DOOR = set(14, 58), GLASS = set(8, 2, 4), CLOTH = set(18, 63);

const GREEN = set(4, 17, 66, 72), OUT = set(8, 2, 1, 9, 25, 63, 58, 16, 21, 60, 26);
export function indoors(lab, W, H) {
  let any = false; for (let i = 0; i < lab.length; i += 7) if (lab[i] === 4 || lab[i] === 72 || lab[i] === 66) { any = true; break; } if (!any) return lab; const seen = new Uint8Array(W * H), out = lab.slice();
  for (let s = 0; s < lab.length; s++) { if (seen[s] || !GREEN[lab[s]]) continue; const Q = [s], rim = [0, 0]; let floor = 0; seen[s] = 1;
    for (let k = 0; k < Q.length; k++) { const i = Q[k], x = i % W, y = i / W | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= W || v >= H) continue; const j = v * W + u; if (GREEN[lab[j]]) { if (!seen[j]) { seen[j] = 1; Q.push(j); } } else { rim[OUT[lab[j]] ? 1 : 0]++; if (b === 1 && (lab[j] === 3 || lab[j] === 28)) floor++; } } }
    if (floor > 3 || rim[0] > rim[1]) for (const i of Q) out[i] = 17; }
  return out;
}

/** camera → world, row by row. yaw clockwise, pitch up, roll = the top of the picture leans to the left for plus. */
export function turn(yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // camera: a right, b up, c ahead → level frame → world
  const m = (a, b, c) => { const X = a * cr - b * sr, Y = a * sr + b * cr, f = c * cp - Y * sp, u = c * sp + Y * cp; return [sy * f + cy * X, cy * f - sy * X, u]; };
  const A = m(1, 0, 0), B = m(0, 1, 0), C = m(0, 0, 1);
  return [A[0], B[0], C[0], A[1], B[1], C[1], A[2], B[2], C[2]];
}
/** a world direction in the picture: [u, v] from 0 to 1, or null when it is behind or outside. */
export function see(F, dx, dy, dz) {
  const R = F.R, c = R[2] * dx + R[5] * dy + R[8] * dz; if (c < 0.05) return null;
  const u = 0.5 + F.fx * (R[0] * dx + R[3] * dy + R[6] * dz) / c, v = 0.5 - F.fy * (R[1] * dx + R[4] * dy + R[7] * dz) / c;
  return u < 0 || u >= 1 || v < 0 || v >= 1 ? null : [u, v];
}

// ---- 1. edges: for every bearing of every picture, where the ceiling ends and where the floor ends
const STEP = 0.15 * RAD, AZ = 1 * RAD;
/** all pictures together: at a bearing and a slope, is it the plain wall or something tall before it? One picture alone, looking at a wardrobe's foot, says "wall". */
const MA = 180, ME = 90, cell = (az, el) => ((Math.round(az / TAU * MA) % MA) + MA) % MA * ME + clamp(Math.round((el / Math.PI + 0.5) * ME), 0, ME - 1);
export const atlas = () => ({ tall: new Float32Array(MA * ME), wall: new Float32Array(MA * ME) });
function sort(e, G) { if (e.sort !== 0) return; let a = 0, b = 0; for (let d = 2; d <= 62; d += 2) for (let s = -1; s <= 1; s++) { const i = cell(e.az + s * 2 * RAD, e.el + (e.up ? -d : d) * RAD); a += G.tall[i] > G.wall[i] ? 1 : 0; b += G.wall[i] >= G.tall[i] && G.wall[i] > 0 ? 1 : 0; } if (a > b && a > 8) e.sort = 1; }
export function edges(F, k = 0, G = null) {
  const { lab, W, H } = F, out = [], yaw = Math.atan2(F.R[2], F.R[5]);
  const half = Math.min(80 * RAD, Math.atan(0.5 / F.fx) + 25 * RAD);
  for (let j = Math.ceil((yaw - half) / AZ); j * AZ <= yaw + half; j++) {
    const az = j * AZ, sx = Math.sin(az), sy = Math.cos(az), col = [];
    for (let el = 80 * RAD; el > -80 * RAD; el -= STEP) {
      const ce = Math.cos(el), q = see(F, sx * ce, sy * ce, Math.sin(el));
      if (!q) { if (col.length) break; continue; }
      col.push([el, lab[Math.min(H - 1, q[1] * H | 0) * W + Math.min(W - 1, q[0] * W | 0)], Math.min(q[0], 1 - q[0], q[1], 1 - q[1])]);
      if (G && col.length % 7 === 0) { const c = col.at(-1)[1], i = cell(az, el); if (TALL[c]) G.tall[i]++; else if (WALLISH[c]) G.wall[i]++; }
    }
    if (col.length < 30) continue;
    // down from the top: ceiling (or a lamp hanging there), then what is below it
    const run = (dir, ON, SKIP) => {
      const n = col.length, at = i => dir > 0 ? col[i] : col[n - 1 - i]; let i = 0, on = 0, last = -1;
      for (; i < n; i++) { const c = at(i)[1]; if (ON[c]) { on++; last = i; } else if (SKIP && SKIP[c] && i - last < 60) continue; else { let m = 0; for (let j = i; j < Math.min(n, i + 12); j++) if (ON[at(j)[1]]) m++; if (m >= 6) continue; break; } }
      if (on < 8 || last < 0 || last + 10 >= n) return null;
      if (last + 1 < i && SKIP && !ON[at(last)[1]]) return null;
      const seen = {}; let bad = 0; for (let j = last + 1; j < Math.min(n, last + 14); j++) { const c = at(j)[1]; seen[c] = (seen[c] || 0) + 1; if (ON[c]) bad++; }
      if (SKIP && SKIP[at(last + 1)[1]]) return null;                       // the edge itself is behind the lamp
      const next = +Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0], rim = at(last)[2];
      return { el: (at(last)[0] + at(last + 1)[0]) / 2, next, w: clamp(on / 25, 0.3, 1) * clamp(rim / 0.03, 0.2, 1) * (bad > 3 ? 0.4 : 1) };
    };
    const c = run(1, CEIL, HANG), f = run(-1, FLOOR, null);
    if (c && c.el > 1.5 * RAD) out.push({ k, az, el: c.el, up: 1, next: c.next, w: c.w * (WALLISH[c.next] || TALL[c.next] ? 1 : 0), sort: TALL[c.next] ? 1 : 0 });
    if (f && f.el < -1.5 * RAD) out.push({ k, az, el: f.el, up: 0, next: f.next, w: f.w * (WALLISH[f.next] ? 1 : 0.5), sort: TALL[f.next] ? 1 : WALLISH[f.next] ? 0 : 2 });
  }
  return out;
}

/** how badly an edge speaks against a wall, in units of its own doubt. r: way to the wall, rf: way to what the edge shows, cs: how squarely the wall is looked at. */
const DEEP = 95, USUAL = 60, SD = 0.75 * RAD;
function wrong(e, q, r, H, cs) {
  if (e.sort === 3) return Math.max(-9, Math.min(9, Math.log(Math.max(1, r) / e.r) / 0.09));
  const p = elOf(e.up, r, q.pz, H); if (!Number.isFinite(p)) return 9;
  const d = (p - q.el) / SD * (e.up ? 1 : 1); if (!e.sort) return d;
  const hz = (e.up ? H - q.pz : q.pz), rf = hz / Math.tan(Math.abs(q.el)), dn = (r - rf) * cs;          // how far the wall stands behind that front
  if (dn < -6) return Math.max(-9, Math.min(-0.5, -Math.abs(d)));                                   // a wall in front of it: impossible
  if (e.sort === 2) return 0; return dn > DEEP ? 0.6 + Math.min(4, (dn - DEEP) / 30) : (dn - USUAL) / 60;
}

// ---- 2. the outline
// a wall is a line n·p = d with n = (cos t, sin t) pointing out of the room
const reach = (L, px, py, sx, sy) => { const c = L.nx * sx + L.ny * sy; return c > 0.03 ? (L.d - L.nx * px - L.ny * py) / c : Infinity; };
const elOf = (up, r, hc, H) => r > 0 && r < 1e5 ? Math.atan((up ? H - hc : -hc) / r) : NaN;

/**
 * F: pictures {R, fx, fy, p:[x,y,z above the floor], lab, W, H}
 * o: { metric (the positions are true centimetres), sd: {tilt, arm …} }
 */
const SORTS = new WeakMap();
export function outline(F, o = {}) {
  const E = [], G = atlas(); F.forEach((f, k) => { for (const e of f.edges || (f.edges = edges(f, k, f.map = atlas()))) if (e.w > 0) E.push(o.side === undefined || e.up === o.side ? { ...e, k } : { ...e, k, w: e.w * 0.15 }); });
  /* wall or cupboard: the same for every reading of the same pictures, so it is found once (kept with the edges of the first picture) */ const keep = F[0] && F[0].edges, all = F.map(f => f.edges), had = keep && SORTS.get(keep); if (had && had.all.length === all.length && had.all.every((q, i) => q === all[i])) for (let i = 0; i < E.length; i++) E[i].sort = had.sort[i]; else { for (const f of F) for (const s of ['tall', 'wall']) for (let i = 0; i < MA * ME; i++) G[s][i] += f.map[s][i]; for (const e of E) sort(e, G); if (keep) SORTS.set(keep, { all, sort: E.map(e => e.sort) }); } if (o.more) E.push(...o.more);
  if (E.length < 40) return { ok: false, why: 'few', E };
  const c = [0, 0]; for (const f of F) { c[0] += f.p[0] / F.length; c[1] += f.p[1] / F.length; }
  const h0 = F.reduce((s, f) => s + f.p[2], 0) / F.length;
  // height of the ceiling: at bearings where both edges are seen
  let H = o.top || 0;
  if (!H) {
    const B = new Map(); for (const e of E) { if (e.w < 0.3 || e.sort) continue; const j = Math.round(wrap(e.az) / AZ), b = B.get(j) || [[], []]; b[e.up].push(Math.tan(Math.abs(e.el))); B.set(j, b); }
    const q = []; for (const [f, u] of B.values()) if (f.length && u.length) q.push(Math.log(med(u) / med(f)));
    if (q.length >= 6) { let best = -1; for (let v = Math.log(0.25); v < Math.log(2.6); v += 0.02) { let s = 0; for (const x of q) s += Math.exp(-0.5 * ((x - v) / 0.05) ** 2); s *= Math.exp(-0.5 * ((v - Math.log(0.8)) / 0.35) ** 2); if (s > best) { best = s; H = h0 * (1 + Math.exp(v)); } } } else H = h0 * 1.8;
  }
  const arm0 = o.arm ?? (o.metric ? 0 : 34); let M = { H, tilt: 0, lean: 0, drift: 0, arm: arm0, h: 1 };
  let W = null, th = 0; const ban = [];
  for (let turnNo = 0; turnNo < 5; turnNo++) {
    const P = points(E, F, M); if (P.length < 30) return { ok: false, why: 'few', E };
    th = turnNo && W ? th : o.th ?? grain(P);
    const C = lines(P, th, c); if (o.walls) for (const w of o.walls(P, th, c)) { const t = th + w.q * Math.PI / 2, nx = Math.cos(t), ny = Math.sin(t); if (!C.some(k => k.q === w.q && Math.abs(k.d - nx * c[0] - ny * c[1] - w.d) < 12)) C.push({ t, nx, ny, d: w.d + nx * c[0] + ny * c[1], q: w.q, made: true }); } if (C.length < 3) return { ok: false, why: 'lines', E, P };
    W = path(E, F, M, C, c, ban, o.turn || 1); if (!W) return { ok: false, why: 'path', E, P, C };
    const more = turnNo < 4 && !o.trust ? doubtful(E, F, M, W, c, turnNo) : []; if (more.length) { ban.push(...more); continue; }
    const r = settle(E, F, M, W, th, c, o); th = r.th; if (turnNo > 1) break;
  }
  // fewer walls, if the pictures are explained about as well: a cupboard or a curtain often looks like a corner
  let poly = corners(W.walls); let now = poly ? judge(E, F, M, W.walls, poly, c) : 1e9;
  for (let go = 0, left = 7; go < 6 && left > 0; go++) {
    const L = W.walls, n = L.length, T = []; if (n < 5) break;
    for (let i = 0; i < n; i++) for (const k of [1, 2, 3, 4]) { if (n - k < 4) continue; const a = L[(i + n - 1) % n], b = L[(i + k) % n]; if (a === b || Math.abs(a.nx * b.ny - a.ny * b.nx) < 0.5) continue; const keep = L.filter((_, j) => (j - i + n) % n >= k).map(w => ({ ...w })), p = corners(keep); if (!p || !round(p)) continue; const v = judge(E, F, M, keep, p, c); if (v < now + 22) T.push({ v, keep }); }
    T.sort((a, b) => a.v - b.v); let took = false; for (const q of T.slice(0, 3)) { if (left-- <= 0) break; const M2 = { ...M }, W2 = { ...W, walls: q.keep, done: true }; const r = settle(E, F, M2, W2, th, c, o), p = corners(W2.walls), v = p && round(p) ? judge(E, F, M2, W2.walls, p, c) : 1e9; if (v < now) { M = M2; W = W2; th = r.th; poly = p; now = v; took = true; break; } }
    if (!took) break;
  }
  if (!poly) return { ok: false, why: 'corners', E, W };
  return { ok: true, poly, H: M.H, M, th, walls: W.walls, E, err: W.err, centre: c, cover: W.cover, score: now, banned: ban.length };
}
const round = P => { let a = 0; const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } if (Math.abs(a) < 20000) return false; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const A = P[i], B = P[i + 1], C = P[j], D = P[(j + 1) % n], s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (s(A, B, C) * s(A, B, D) < 0 && s(C, D, A) * s(C, D, B) < 0) return false; } return true; };
/** along a bearing from (px, py): which wall comes first, how far, how near its end */
function first(P, px, py, sx, sy) { let r = 1e9, k = -1, e = 0; const n = P.length; for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = sx * ey - sy * ex; if (Math.abs(det) < 1e-9) continue; const t = ((A[0] - px) * ey - (A[1] - py) * ex) / det, u = ((A[0] - px) * sy - (A[1] - py) * sx) / det; if (t > 1 && t < r && u >= -1e-6 && u <= 1.000001) { r = t; k = i; e = Math.min(u, 1 - u) * Math.hypot(ex, ey); } } return [k, r, e]; }
/** what the pictures say against this outline, bearing by bearing, and something for every wall */
function judge(E, F, M, L, P, c) {
  const N = 180, s = new Float64Array(N), w = new Float64Array(N); for (const e of E) { const q = ray(e, F, M), sx = Math.sin(q.az), sy = Math.cos(q.az), r0 = Math.min(900, (e.up ? M.H - q.pz : q.pz) / Math.tan(Math.abs(q.el))), b = Math.atan2(q.px + r0 * sx - c[0], q.py + r0 * sy - c[1]), i = ((Math.round(b / TAU * N) % N) + N) % N, [k, r] = first(P, q.px, q.py, sx, sy), v = k < 0 ? 6 : Math.min(6, wrong(e, q, r, M.H, Math.abs(L[k].nx * sx + L[k].ny * sy)) ** 2); s[i] += e.w * v; w[i] += e.w; }
  let v = 0; for (let i = 0; i < N; i++) if (w[i] > 0) v += s[i] / w[i] * Math.min(1, w[i] / 1.2); for (const q of L) v += 5 + (q.q < 0 ? 6 : 0); return v;
}

/** the true bearing and slope of an edge after the small corrections. */
function ray(e, F, M) {
  const f = F[e.k], yaw = f.yaw ?? (f.yaw = Math.atan2(f.R[2], f.R[5])); if (e.of !== yaw) { const rel = wrap(e.az - yaw); e.of = yaw; e.rc = Math.cos(rel); e.rs = Math.sin(rel); }
  // tilt: the sensor's fixed fault up/down; lean: sideways; both act through the picture's own axes
  const el = e.el + M.tilt * e.rc + M.lean * e.rs, az = e.az + M.drift * (f.turned ?? 0) + M.lean * 0;
  const a = M.arm; return a ? { az, el, px: f.p[0] + a * Math.sin(yaw), py: f.p[1] + a * Math.cos(yaw), pz: f.p[2] * M.h } : { az, el, px: f.p[0], py: f.p[1], pz: f.p[2] * M.h };
}
function points(E, F, M) {
  const P = []; for (const e of E) { const q = ray(e, F, M), t = Math.tan(Math.abs(q.el)), r = (e.up ? M.H - q.pz : q.pz) / t; if (!(r > 20 && r < 1500)) continue; const sd = 0.6 * RAD * r * (t + 1 / t) + 2; P.push({ e, x: q.px + r * Math.sin(q.az), y: q.py + r * Math.cos(q.az), sd, w: e.w }); }
  return P;
}
/** the direction of the walls: pieces of edge between neighbours, all folded into a quarter turn. */
function grain(P) {
  const N = 180, h = new Float64Array(N), by = new Map(); for (const p of P) { const k = p.e.k * 2 + p.e.up; (by.get(k) || by.set(k, []).get(k)).push(p); }
  for (const L of by.values()) for (const g of [5, 9]) for (let i = 0; i + g < L.length; i++) { const a = L[i], b = L[i + g]; if (a.e.sort === 2 || b.e.sort === 2) continue; if (Math.abs(b.e.az - a.e.az) > (g + 1.5) * AZ) continue; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); if (l < 8 || l > 260) continue; let m = L[i + (g >> 1)]; const off = Math.abs((m.x - a.x) * dy - (m.y - a.y) * dx) / l; if (off > 0.06 * l + 1) continue; const t = Math.atan2(dy, dx) / RAD; h[Math.round((((t % 90) + 90) % 90) * 2) % N] += l * Math.min(a.w, b.w) / (1 + (a.sd + b.sd) / 20); }
  let best = 0, bv = -1; for (let i = 0; i < N; i++) { let s = 0; for (let j = -10; j <= 10; j++) s += h[(i + j + N) % N] * Math.exp(-0.5 * (j / 4) ** 2); if (s > bv) { bv = s; best = i; } }
  let s = 0, n = 0; for (let j = -8; j <= 8; j++) { const v = h[(best + j + N) % N]; s += v * j; n += v; }
  return (best + (n ? s / n : 0)) / 2 * RAD;
}
/** where walls may be: heaps of points along the two directions, and slanting ones out of what is left. */
function lines(P, th, c) {
  const C = [];
  for (let q = 0; q < 4; q++) {
    const t = th + q * Math.PI / 2, nx = Math.cos(t), ny = Math.sin(t), B = 4, N = 400, h = new Float64Array(N);
    for (const p of P) { if (p.e.sort === 2) continue; let v = nx * (p.x - c[0]) + ny * (p.y - c[1]); const u = Math.hypot(p.x - c[0], p.y - c[1]); if (v < 15 || v < 0.12 * u) continue; const s = Math.max(3, p.sd * 0.6) / B; if (p.e.sort) { if (v < 0.5 * u) continue; v += USUAL; } const i0 = v / B; for (let i = Math.max(0, Math.floor(i0 - 3 * s)); i <= Math.min(N - 1, i0 + 3 * s); i++) h[i] += p.w / s * Math.exp(-0.5 * ((i - i0) / s) ** 2); }
    const L = []; for (let i = 1; i < N - 1; i++) if (h[i] >= h[i - 1] && h[i] > h[i + 1] && h[i] > 0.5) { const a = h[i - 1], b = h[i], d = h[i + 1], o = (a - d) / (2 * (a - 2 * b + d) || 1); L.push({ t, q, nx, ny, d: (i + clamp(o, -0.5, 0.5)) * B + nx * c[0] + ny * c[1], s: b }); }
    L.sort((a, b) => b.s - a.s); C.push(...L.slice(0, 9));
  }
  // slanting walls: pairs of points of one edge, many points near the line
  const by = new Map(); for (const p of P) { const k = p.e.k * 2 + p.e.up; (by.get(k) || by.set(k, []).get(k)).push(p); }
  const S = []; for (const L of by.values()) for (let i = 0; i + 14 < L.length; i += 7) { const a = L[i], b = L[i + 14]; if (a.e.sort || b.e.sort || !a.e.up) continue; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); if (l < 40 || l > 500 || Math.abs(b.e.az - a.e.az) > 16 * AZ) continue; let nx = dy / l, ny = -dx / l; if (nx * (a.x - c[0]) + ny * (a.y - c[1]) < 0) { nx = -nx; ny = -ny; } const t = Math.atan2(ny, nx); let off = Math.abs(wrap((t - th) * 4)) / 4; if (off < 9 * RAD) continue; const d = nx * a.x + ny * a.y; if (d - nx * c[0] - ny * c[1] < 25) continue; let s = 0; for (const p of P) { if (p.e.sort) continue; const e = Math.abs(nx * p.x + ny * p.y - d); if (e < 2.5 * Math.max(3, p.sd * 0.6) && Math.hypot(p.x - (a.x + b.x) / 2, p.y - (a.y + b.y) / 2) < l) s += p.w; } if (s > 14) S.push({ t, q: -1, nx, ny, d, s: s / 4 }); }
  S.sort((a, b) => b.s - a.s); const K = []; for (const s of S) { if (K.length >= 5) break; if (K.every(k => Math.abs(wrap(k.t - s.t)) > 8 * RAD || Math.abs(k.d - s.d) > 25)) K.push(s); } C.push(...K);
  return C;
}
/** once round: which wall is seen at which bearing. The cheapest closed chain of walls. */
function path(E, F, M, C, c, ban, cheap = 1) {
  const N = 180, dA = TAU / N, n = C.length, cost = new Float64Array(N * n), has = new Float64Array(N), CUT = 6, low = new Float64Array(N);
  const Q = E.map(e => ray(e, F, M)), wsum = new Float64Array(N);
  E.forEach((e, i) => { const q = Q[i], sx = Math.sin(q.az), sy = Math.cos(q.az), f = [];
    for (let j = 0; j < n; j++) { const r = reach(C[j], q.px, q.py, sx, sy); f[j] = Math.min(CUT, wrong(e, q, r, M.H, C[j].nx * sx + C[j].ny * sy) ** 2); }
    // the bearing as seen from the middle
    const r0 = (e.up ? M.H - q.pz : q.pz) / Math.tan(Math.abs(q.el)), b = Math.atan2(q.px + r0 * sx - c[0], q.py + r0 * sy - c[1]), i0 = ((Math.round(b / dA) % N) + N) % N;
    if (!e.up && !e.sort) low[i0] = 1; wsum[i0] += e.w; for (let j = 0; j < n; j++) cost[i0 * n + j] += e.w * f[j]; });
  let cover = 0; for (let i = 0; i < N; i++) { if (wsum[i] > 0) { cover++; const s = Math.min(1, wsum[i] / 1.2) / wsum[i]; for (let j = 0; j < n; j++) cost[i * n + j] *= s; has[i] = 1; }
    // a wall that does not look this way at all cannot be seen here; far ones cost a little
    const a = i * dA, sx = Math.sin(a), sy = Math.cos(a); for (let j = 0; j < n; j++) { const r = reach(C[j], c[0], c[1], sx, sy); if (r === Infinity || r < 10) cost[i * n + j] += 40; else cost[i * n + j] += 0.02 * Math.min(10, r / 200) + (C[j].q < 0 ? 0.35 : 0) + (C[j].made ? 0.06 : 0); } }
  for (const b of ban) for (let i = 0; i < N; i++) { if (((i - b.from + N) % N) >= b.n) continue; for (let j = 0; j < n; j++) if (Math.abs(wrap(C[j].t - b.t)) < 0.05 && Math.abs(C[j].d - b.d) < 14) cost[i * n + j] = 60; else cost[i * n + j] *= 0.25; }
  // changing from wall a to wall b: at their corner it is cheap, elsewhere it needs a step in between
  const TURN = 5 * cheap, JUMP = 11 * cheap, near = new Int32Array(n * n).fill(-1);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (a === b) continue; const A = C[a], B = C[b], det = A.nx * B.ny - A.ny * B.nx; if (Math.abs(det) < 0.35) continue; const x = (A.d * B.ny - B.d * A.ny) / det, y = (A.nx * B.d - B.nx * A.d) / det; near[a * n + b] = ((Math.round(Math.atan2(x - c[0], y - c[1]) / dA) % N) + N) % N; }
  const go = (a, b, i) => { const k = near[a * n + b]; if (k >= 0) { let d = Math.abs(k - i); d = Math.min(d, N - d); if (d <= 1) return TURN + (C[a].q < 0 || C[b].q < 0 ? 2 : 0); if (d <= 3) return TURN + 1.5 * d; } return JUMP; };
  const near2 = Array.from({ length: N * n }, () => null); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const k = near[a * n + b]; if (a === b || k < 0) continue; for (let d = -3; d <= 3; d++) { const i = ((k + d) % N + N) % N; (near2[i * n + b] || (near2[i * n + b] = [])).push(a, go(a, b, i)); } }
  // start where one wall is clearest
  let s0 = 0, sg = -1; for (let i = 0; i < N; i++) { if (!has[i]) continue; let m = 1e9, m2 = 1e9; for (let j = 0; j < n; j++) { let s = 0; for (let d = -2; d <= 2; d++) s += cost[((i + d + N) % N) * n + j]; if (s < m) { m2 = m; m = s; } else if (s < m2) m2 = s; } if (m2 - m > sg) { sg = m2 - m; s0 = i; } }
  let bestAll = null;
  const starts = [...Array(n).keys()].sort((a, b) => cost[s0 * n + a] - cost[s0 * n + b]).slice(0, 4);
  for (const st of starts) {
    let v = new Float64Array(n).fill(1e9); v[st] = cost[s0 * n + st]; const from = new Int16Array((N + 1) * n);
    for (let k = 1; k <= N; k++) { const i = (s0 + k) % N, w = new Float64Array(n).fill(1e9); let m = 1e9, mi = 0; for (let a = 0; a < n; a++) if (v[a] < m) { m = v[a]; mi = a; }
      for (let b = 0; b < n; b++) { let x = v[b], f = b; if (m + JUMP < x) { x = m + JUMP; f = mi; } const q = near2[i * n + b]; if (q) for (let c = 0; c < q.length; c += 2) { const y = v[q[c]] + q[c + 1]; if (y < x) { x = y; f = q[c]; } } w[b] = x + (k < N ? cost[i * n + b] : 0); from[k * n + b] = f; } v = w; }
    if (v[st] < (bestAll?.v ?? 1e9)) { const way = new Int16Array(N); let b = st; for (let k = N; k > 0; k--) { b = from[k * n + b]; way[(s0 + k - 1) % N] = b; } bestAll = { v: v[st], way }; }
  }
  if (!bestAll) return null; const way = bestAll.way;
  // the chain of walls
  let i0 = 0; while (i0 < N && way[i0] === way[(i0 + N - 1) % N]) i0++; if (i0 === N) return null;
  const chain = []; for (let k = 0; k < N; k++) { const i = (i0 + k) % N; if (!k || way[i] !== way[(i + N - 1) % N]) chain.push({ j: way[i], from: i, n: 0, seen: 0 }); const w = chain.at(-1); w.n++; w.seen += has[i]; }
  const walls = chain.map(w => ({ ...C[w.j], from: w.from, span: w.n, seen: w.seen }));
  chain.forEach((w, i) => { const a = chain[(i + chain.length - 1) % chain.length], b = chain[(i + 1) % chain.length], hinge = (p, q, at) => { const k = near[p.j * n + q.j]; if (k < 0) return false; const d = Math.abs(k - at); return Math.min(d, N - d) <= 3; }; w.stepL = !hinge(a, w, w.from); w.stepR = !hinge(w, b, b.from); w.low = 0; for (let k = 0; k < w.n; k++) w.low += low[(w.from + k) % N]; });

  return { walls, way, i0, chain, cover: cover / N, N, dA };
}
/** what a mirror or the light through a gap makes us believe: a recess that only the ceiling speaks for. */
function doubtful(E, F, M, W, c) {
  const L = W.chain, n = L.length, out = []; if (n < 5) return out; const beyond = (from, span, A, line) => { floor ??= E.filter(e => !e.up && e.sort !== 3).map(e => { const q = ray(e, F, M), r = q.pz / Math.tan(Math.abs(q.el)), x = q.px + r * Math.sin(q.az), y = q.py + r * Math.cos(q.az); return r < 1500 ? [x, y, ((Math.round(Math.atan2(x - c[0], y - c[1]) / W.dA) % W.N) + W.N) % W.N] : null; }).filter(Boolean); const say = new Set(); for (const p of floor) if ((p[2] - from + W.N) % W.N < span && A.nx * p[0] + A.ny * p[1] > line) say.add(p[2]); return say.size; };
  let floor = null; for (let i = 0; i < n; i++) for (const g of [1, 2, -1, -2]) { const A = W.walls[(i + g + n) % n], D = W.walls[i]; if (D.q < 0 || A.q !== D.q || D.d - A.d < 150 || L[i].n > 40) continue; const mid = g > 0 ? [i, g > 1 ? (i + 1) % n : -1] : [g < -1 ? (i + n - 1) % n : -1, i], use = mid.filter(m => m >= 0), from = L[use[0]].from, span = use.reduce((s, m) => s + L[m].n, 0); if (beyond(from, span, A, A.d + 20) > 0.15 * span) continue; for (const m of use) out.push({ from, n: span, t: W.walls[m].t, d: W.walls[m].d }); }
  // a "wall" that is mostly the front of wardrobes: the wall is behind it
  const by = Array.from({ length: n }, () => [0, 0]); for (const e of E) { if (e.sort > 1) continue; const q = ray(e, F, M), r = (e.up ? M.H - q.pz : q.pz) / Math.tan(Math.abs(q.el)), x = q.px + r * Math.sin(q.az), y = q.py + r * Math.cos(q.az), k = ((Math.round(Math.atan2(x - c[0], y - c[1]) / W.dA) % W.N) + W.N) % W.N, i = L.findIndex(w => (k - w.from + W.N) % W.N < w.n); if (i < 0) continue; const D = W.walls[i]; if (Math.abs(D.nx * x + D.ny * y - D.d) < 16) by[i][e.sort] += e.w; }
  L.forEach((w, i) => { if (by[i][1] > by[i][0] && by[i][1] > 6) out.push({ from: (w.from + W.N - 1) % W.N, n: w.n + 2, t: W.walls[i].t, d: W.walls[i].d }); });
  if (out.length) return out;
  for (let i = 0; i < n; i++) for (let g = 2; g <= 4 && g < n - 1; g++) {
    const A = W.walls[i], B = W.walls[(i + g) % n]; if (A.q < 0 || A.q !== B.q || Math.abs(A.d - B.d) > 40) continue;
    const mid = []; let span = 0, deep = 0; for (let k = 1; k < g; k++) { const m = (i + k) % n; mid.push(m); span += L[m].n; if (W.walls[m].q === A.q) deep = Math.max(deep, W.walls[m].d - Math.max(A.d, B.d)); }
    if (deep < 35 || span > 45) continue; const line = Math.max(A.d, B.d) + 20, from = L[mid[0]].from;
    if (beyond(from, span, A, line) > 0.15 * span) continue; for (const m of mid) out.push({ from, n: span, t: W.walls[m].t, d: W.walls[m].d });
  }
  return out;
}
/** walls that follow each other but are parallel (a step, a wall that hides another) get the piece between them. */
function link(L, c) {
  const out = []; for (let i = 0; i < L.length; i++) { const A = L[i], B = L[(i + 1) % L.length]; out.push(A); const det = A.nx * B.ny - A.ny * B.nx;
    if (Math.abs(det) >= 0.35) continue;
    // the step stands at the bearing where one ends and the other begins, on the nearer wall's side
    const a = B.from * TAU / 180 - Math.PI / 180, sx = Math.sin(a), sy = Math.cos(a), ra = reach(A, c[0], c[1], sx, sy), rb = reach(B, c[0], c[1], sx, sy), r = Math.min(ra, rb); if (!(r < 1500)) continue;
    const x = c[0] + r * sx, y = c[1] + r * sy; let nx = -A.ny, ny = A.nx; const cand = [{ nx, ny }, { nx: -nx, ny: -ny }].map(n => ({ ...n, d: n.nx * x + n.ny * y })), k = cand.find(n => (rb > ra) === (n.nx * sx + n.ny * sy < 0)) || cand[0];
    out.push({ ...k, t: Math.atan2(k.ny, k.nx), q: A.q < 0 ? -1 : (A.q + 1) % 4, step: 1, from: B.from, span: 0, seen: 0 }); }
  return out;
}
export function corners(L) {
  const n = L.length; if (n < 3) return null; const P = []; for (let i = 0; i < n; i++) { const A = L[(i + n - 1) % n], B = L[i], det = A.nx * B.ny - A.ny * B.nx; if (Math.abs(det) < 0.15) return null; P.push([(A.d * B.ny - B.d * A.ny) / det, (A.nx * B.d - B.nx * A.d) / det]); } return P; // P[i] = where wall i begins
}
/** all numbers together: walls, direction, ceiling, and the phone's own faults, so that all edges fit best. */
function settle(E, F, M, W, th, c, o) {
  if (!W.done) W.walls = link(W.walls, c); const L = W.walls, n = L.length, Q0 = E.map(e => ray(e, F, M)), P0 = corners(L);
  // which edge belongs to which wall
  const own = E.map((e, i) => { const q = Q0[i], sx = Math.sin(q.az), sy = Math.cos(q.az); let j = -1, r = 0, rim = 0;
    if (P0) [j, r, rim] = first(P0, q.px, q.py, sx, sy); if (j < 0) return -1; const d = Math.abs(wrong(e, q, r, M.H, Math.abs(L[j].nx * sx + L[j].ny * sy))); return d < (e.sort ? 1.2 : rim < 0.04 * r ? 1.6 : W.done ? 5 : 4) ? j : -1; });
  const sd = { tilt: 0.9 * RAD, lean: 0.7 * RAD, drift: 0.02, arm: o.metric ? 1.5 : 12, h: 0.0001, H: 80, ...(o.metric ? { tilt: 0.3 * RAD, lean: 0.3 * RAD, drift: 0.004 } : {}), ...(o.sd || {}) };
  const names = ['H', 'tilt', 'lean', 'drift', 'arm', 'h'].filter(k => sd[k] > 0.001), m = 1 + names.length + n, x = new Float64Array(m); x[0] = th; names.forEach((k, i) => x[1 + i] = M[k]); L.forEach((w, i) => x[1 + names.length + i] = w.d); const x0 = x.slice(), start = { H: M.H, tilt: 0, lean: 0, drift: 0, arm: o.arm ?? (o.metric ? 0 : 34), h: 1 };
  const off = L.map(w => w.q < 0 ? wrap(w.t - th) : w.q * Math.PI / 2);
  const use = E.map((_, i) => i).filter(i => own[i] >= 0), U = use.length, wall = Int32Array.from(use, i => own[i]), much = Float64Array.from(use, i => 1.25 * Math.sqrt(E[i].w * (E[i].sort ? 0.15 : 1))), mine = L.map((_, j) => { const l = []; for (let i = 0; i < U; i++) if (wall[i] === j) l.push(i); return Int32Array.from(l); });
  const lens = x => { const N = { ...M }; names.forEach((k, i) => N[k] = x[1 + i]); return { H: N.H, Q: use.map(i => { const e = E[i], q = ray(e, F, N); if (e.on !== q.az) { e.on = q.az; e.sa = Math.sin(q.az); e.ca = Math.cos(q.az); } q.sx = e.sa; q.sy = e.ca; return q; }) }; }, rows = x => L.map((w, i) => { const t = x[0] + off[i]; return { nx: Math.cos(t), ny: Math.sin(t), d: x[1 + names.length + i] }; });
  const one = (i, q, k, H) => wrong(E[use[i]], q, reach(k, q.px, q.py, q.sx, q.sy), H, k.nx * q.sx + k.ny * q.sy) * much[i], every = (C, K, H) => { const r = new Float64Array(U); for (let i = 0; i < U; i++) r[i] = one(i, C.Q[i], K[wall[i]], H); return r; };
  const res = x => { const C = lens(x); return every(C, rows(x), C.H); };
  const prior = x => names.map((k, i) => (x[1 + i] - start[k]) / sd[k] * 3);   // edges are not independent: the priors count three times
  const huber = r => { const a = Math.abs(r); return a < 1 ? 1 : 1 / a; };
  let lam = 1e-3, J = null, A = null, cur = null; const sum = r => r.reduce((s, v) => { const a = Math.abs(v); return s + (a < 1 ? v * v : 2 * a - 1); }, 0);
  for (let it = 0; it < 14; it++) {
    const C = lens(x), K = rows(x), r = every(C, K, C.H), pr = prior(x); cur = sum(r) + pr.reduce((s, v) => s + v * v, 0); J = [];
    for (let j = 0; j < m; j++) { const s = j === 0 ? 1e-4 : j <= names.length ? { H: 0.2, tilt: 1e-4, lean: 1e-4, drift: 1e-4, arm: 0.1, h: 1e-3 }[names[j - 1]] : 0.2, y = x.slice(), D = new Float64Array(U); y[j] += s; if (j > names.length) { const w = j - 1 - names.length, k = { ...K[w], d: y[j] }; for (const i of mine[w]) D[i] = (one(i, C.Q[i], k, C.H) - r[i]) / s; } else { const a = j === 0 ? every(C, rows(y), C.H) : names[j - 1] === 'H' ? every(C, K, y[j]) : every(lens(y), K, C.H); for (let i = 0; i < U; i++) D[i] = (a[i] - r[i]) / s; } J.push(D); }
    A = Array.from({ length: m }, () => new Float64Array(m)); const g = new Float64Array(m); const wt = r.map(huber);
    for (let a = 0; a < m; a++) { for (let b = a; b < m; b++) { let s = 0; const p = J[a], q = J[b]; if (b > names.length) { if (a === b || a <= names.length) for (const i of mine[b - 1 - names.length]) s += p[i] * q[i] * wt[i]; } else for (let i = 0; i < r.length; i++) s += p[i] * q[i] * wt[i]; A[a][b] = A[b][a] = s; } let s = 0; for (let i = 0; i < r.length; i++) s += J[a][i] * r[i] * wt[i]; g[a] = s; }
    if (o.th !== undefined) { const v = 9 / (0.4 * RAD) ** 2; A[0][0] += v; g[0] += v * (x[0] - th); }
    names.forEach((k, i) => { const v = 9 / sd[k] ** 2; A[1 + i][1 + i] += v; g[1 + i] += v * (x[1 + i] - start[k]); });
    for (let i = 0; i < n; i++) { const a = 1 + names.length + i; if (A[a][a] < 1e-6) { A[a][a] += 1; } A[a][a] += 1e-6; }
    let done = false; for (let t = 0; t < 6; t++) { const B = A.map((q, i) => { const c = q.slice(); c[i] *= 1 + lam; return c; }), dx = solve(B, g); if (!dx) { lam *= 10; continue; } const y = x.map((v, i) => v - dx[i]), s = sum(res(y)) + prior(y).reduce((s, v) => s + v * v, 0); if (s < cur) { const gain = cur - s; x.set(y); lam = Math.max(1e-6, lam / 5); done = gain < 1e-4 * cur; cur = s; break; } lam *= 8; if (t === 5) done = true; } if (done) break;
  }
  names.forEach((k, i) => M[k] = x[1 + i]); L.forEach((w, i) => { const t = x[0] + off[i]; w.t = t; w.nx = Math.cos(t); w.ny = Math.sin(t); w.d = x[1 + names.length + i]; w.n = own.filter(v => v === i).length; });
  // how sure: neighbouring edges err together, so one in five counts
  const inv = inverse(A), R = res(x), used = R.length, s2 = used ? Math.max(0.3, sum(R) / used) * 5 : 1; W.err = L.map((w, i) => { const a = 1 + names.length + i; return Math.sqrt(Math.max(0, inv ? inv[a][a] * s2 : 400)); }); W.cov = inv; W.s2 = s2; W.fit = used ? Math.sqrt(sum(R) / used) * 0.6 : 9; W.used = used / E.length;
  return { th: x[0] };
}
export function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; if (Math.abs(M[p][i]) < 1e-12) return null; [M[i], M[p]] = [M[p], M[i]]; for (let k = i + 1; k < n; k++) { const f = M[k][i] / M[i][i]; if (f) for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}
export function inverse(A) { const n = A.length, C = []; for (let j = 0; j < n; j++) { const e = new Array(n).fill(0); e[j] = 1; const x = solve(A.map(r => [...r]), e); if (!x) return null; C.push(x); } return A.map((_, i) => C.map(c => c[i])); }

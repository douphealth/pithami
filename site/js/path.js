/* Will it come in? A piece is a box [w, d, h] in cm. Every obstacle is a real space with walls, floor and ceiling; the answer is a real
   movement of the box through that space, and the picture plays exactly this movement. Plain functions, no DOM.
   World: x to the right, y ahead, z up. A frame is { c: centre, R: [direction of w, of d, of h] }.
   air = cm kept free on every side of the box, for hands and packing: the box is made that much larger before anything is asked.
   Sizes a person gives: door w h; side (a door in the side of a corridor) a w h c; corner a b h; lift w d h dw dh; stairs w c; turn w e c; low w h. */
const RAD = Math.PI / 180, TWO = Math.PI / 2, { min, max, abs, sin, cos, tan, asin, acos, atan2, hypot, sqrt } = Math;
export const WALL = 16, SLOPE = atan2(17.5, 28), STEP = [28, 17.5], RUN = 9, GAP = 4; // wall thickness; stairs 17.5 high, 28 deep; steps drawn; between two flights
const INF = 3000, big = 1e-6;
/* smallest, largest, usual */
export const SIZES = {
  door: { w: [40, 300, 80], h: [120, 350, 200] }, side: { a: [50, 500, 110], w: [40, 300, 80], h: [120, 350, 200], c: [150, 500, 250] }, corner: { a: [50, 500, 110], b: [50, 500, 110], h: [150, 500, 250] },
  lift: { w: [50, 400, 110], d: [50, 400, 140], h: [150, 400, 215], dw: [40, 300, 80], dh: [150, 350, 200] }, stairs: { w: [50, 300, 90], c: [150, 500, 210] }, turn: { w: [50, 300, 95], e: [50, 400, 100], c: [150, 500, 225] }, low: { h: [60, 350, 190], w: [50, 400, 90] }
};
export const KINDS = Object.keys(SIZES);
export const usual = (kind, o) => { const r = { kind }; for (const k in SIZES[kind]) r[k] = SIZES[kind][k][2]; if (kind === 'turn') r.back = true; return Object.assign(r, o); };
/* lifts by the plate in the cabin: persons, width, depth (common sizes for homes) */
export const LIFTS = [[4, 90, 100, 75], [6, 100, 125, 80], [8, 110, 140, 80], [13, 110, 210, 90]];

const grow = (s, m) => s.map(v => max(0.5, v + 2 * m)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* [along the way, across, up] as numbers of the three sides, the easiest way to carry first: as it stands, on its back, on end */
const WAYS = [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 0, 1], [1, 2, 0], [2, 1, 0]];

/* ---------- small geometry ---------- */
/* can a rectangle p across, q up go through W x H, turned by an angle? Gives the angle or -1. Exact: both limits are arcs of angles that are allowed */
export function rectIn(p, q, W, H) {
  if (p <= W && q <= H) return 0; if (q <= W && p <= H) return TWO; const D = hypot(p, q), arc = (at, lim) => { if (D <= lim) return [[0, TWO]]; if (lim <= 0) return []; const g = acos(lim / D); return [[0, at - g], [at + g, TWO]].filter(v => v[1] >= v[0]); }; let best = -1, wide = -1;
  for (const a of arc(atan2(q, p), W)) for (const b of arc(atan2(p, q), H)) { const lo = max(a[0], b[0]), hi = min(a[1], b[1]); if (hi >= lo && hi - lo > wide) { wide = hi - lo; best = (lo + hi) / 2; } } return best;
}
/* smallest value of f between a and b */
function least(f, a, b, n = 30) { let m = Infinity, at = a; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, v = f(x); if (v < m) { m = v; at = x; } } let lo = max(a, at - (b - a) / n), hi = min(b, at + (b - a) / n); for (let i = 0; i < 22; i++) { const u = lo + (hi - lo) * 0.382, v = lo + (hi - lo) * 0.618; if (f(u) < f(v)) hi = v; else lo = u; } return min(m, f((lo + hi) / 2)); }
/* a rectangle L x T on its way round a corner from a corridor a wide into one b wide, turned by t: what is left between its side and the inner corner, minus T */
const bend = (L, T, a, b) => t => b * sin(t) + a * cos(t) - L * sin(t) * cos(t) - T;
/* the steepest lean of a box L long and V high under a ceiling H, 90 degrees if it can be stood up; -1 if it does not even lie under it */
function lean(L, V, H) { if (V > H) return -1; const D = hypot(L, V); if (D <= H) return TWO; return max(0, atan2(L, V) - acos(H / D)); }
/* the height that a flat box may have on a staircase with headroom c: on the slope, and where the slope begins and ends */
/* over the edge at the top of a flight, box L long and V high at pitch x: how far its nose may and must be beyond the edge (B = floor before the next wall), so that neither the raised tail nor the nose touches the ceiling */
const over = (L, V, c, B) => x => [max(0, L - (c * cos(SLOPE) - V * cos(SLOPE - x)) / max(1e-9, sin(SLOPE - x))), min((c - V * cos(x)) / max(1e-9, sin(x)), B / cos(x), L)];
/* on to the next flight from a landing D deep: where the tail is at pitch x (from the first step; negative = still on the landing) and how high */
const onto = (L, V, D) => x => { const S = SLOPE, d = max(V * sin(x) - D, x < S ? -L * sin(S - x) / sin(S) : 0); return [d, x < S ? max(0, (d + L * cos(x)) * tan(S) - L * sin(x)) : max(0, d) * tan(S)]; };
const roof = (L, V, c, x, [d, z]) => { const b = V * sin(x) - d, top = c - z - V * cos(x), n = L * cos(x) - b, tg = tan(SLOPE); return min(top + max(0, -b) * tg, top - L * sin(x) + max(0, n) * tg, b > 0 && n > 0 ? top - b * tan(x) : INF); };
const flight = (L, c) => least(t => c * cos(t) - L * sin(t) * sin(SLOPE - t) / sin(SLOPE), 0, SLOPE, 16);

/* a tall side may only point up if it came through a door like that (200) or can be stood up under this ceiling */
const stood = (V, a, b, H) => V <= 200 || hypot(V, min(a, b)) <= H;

/* a frame: heading (hx, hy) on the floor, pitch p (nose up), roll a, middle over (cx, cy), lowest point at z */
function pose(k, s, hx, hy, p, a, cx, cy, z, low = true) {
  const U = [hx * cos(p), hy * cos(p), sin(p)], N = [hy, -hx, 0], Z = [-hx * sin(p), -hy * sin(p), cos(p)], ca = cos(a), sa = sin(a), n = N.map((v, i) => v * ca + Z[i] * sa), z2 = Z.map((v, i) => v * ca - N[i] * sa), R = []; R[k[0]] = U; R[k[1]] = n; R[k[2]] = z2; if (dot(cross(R[0], R[1]), R[2]) < 0) R[k[1]] = n.map(v => -v);
  return { c: [cx, cy, low ? z + (abs(R[0][2]) * s[0] + abs(R[1][2]) * s[1] + abs(R[2][2]) * s[2]) / 2 : z], R };
}
/* the same from the lowest point at the tail: q = [x, y, z] */
function tail(k, s, hx, hy, p, q) { const L = s[k[0]], V = s[k[2]]; return pose(k, s, hx, hy, p, 0, q[0] + hx * (cos(p) * L - sin(p) * V) / 2, q[1] + hy * (cos(p) * L - sin(p) * V) / 2, q[2] + (sin(p) * L + cos(p) * V) / 2, false); }
const span = (n, f) => { const o = []; for (let i = 0; i <= n; i++) o.push(f(i / n)); return o; }, mixv = (a, b, t) => a + (b - a) * t;

/* ---------- the obstacles: go(o, s) gives the easiest way { k, p, a, … } for a box of exactly this size, or null; path gives its frames ---------- */
const OPEN = { // straight through a hole: door, low place
  go(o, s) { for (const flat of [true, false]) for (const k of WAYS) { const a = rectIn(s[k[1]], s[k[2]], o.w, o.h); if (a < 0 || flat && a !== 0) continue; if (a === TWO) continue; return { k, a, p: 0 }; } return null; },
  path(o, s, g, t = WALL) { const L = s[g.k[0]]; return span(70, u => pose(g.k, s, 0, 1, 0, g.a, o.w / 2, mixv(-L / 2 - 85, t + L / 2 + 70, u), 0)); }
};
/* round a corner, or into a door in the side of the corridor. The corridor runs along x (0 > y > -a), the way goes on to y > 0 between x = 0 and x = b */
function round(o, s, door) {
  const a = o.a, b = door ? o.w : o.b, H = door ? o.c : o.h, D = door ? o.h : H; let best = null, cost = 9;
  for (const k of WAYS) for (const m of [0, 1, 2]) { // flat, leaning, on end
    const L = s[k[0]], T = s[k[1]], V = s[k[2]]; if (m === 2 && (hypot(L, V) > H || L > D) || m < 2 && V > min(H, D) || !stood(V, L, T, H)) continue; const p = m === 0 ? 0 : m === 2 ? TWO : lean(L, V, min(H, D)); if (m === 1 && (p < 0.05 || p === TWO) || p < 0) continue; const l = L * cos(p) + V * sin(p), c = (k[2] === 2 ? 0 : k[2] === 1 ? 1 : 2) + m * 0.6; if (c >= cost) continue;
    if (T > a) continue; if (l <= b && l <= 1.1 * max(T, 60)) { best = { k, p, a: 0, slide: true, l }; cost = c; continue; }
    if (T <= b) { const end = door ? min(TWO, asin(min(1, T / hypot(b, WALL))) + atan2(WALL, b)) : TWO; if (least(bend(l, T, a, b), 0, end, 34) >= 0) { best = { k, p, a: 0, l, end }; cost = c; continue; } } if (l <= b) { best = { k, p, a: 0, slide: true, l }; cost = c; }
  } return best;
}
function roundPath(o, s, g, door) {
  const a = o.a, b = door ? o.w : o.b, T = s[g.k[1]], { l, p, k } = g, F = (hx, hy, x, y) => pose(k, s, hx, hy, p, 0, x, y, 0), far = door ? WALL + 75 : 90;
  if (g.slide) return span(30, u => F(-1, 0, mixv(b + l / 2 + 60, b / 2, u), -a / 2)).concat(span(34, u => F(-1, 0, b / 2, mixv(-a / 2, T / 2 + far, u))));
  /* the front left corner slides along the wall x = 0; between "tail at the back wall" and "side at the inner corner" it keeps to the middle */
  const y0 = t => { const lo = l * sin(t) - a, up = cos(t) < 1e-4 ? Infinity : (b * sin(t) - T) / cos(t); return door ? min(up, max(lo + min((up - lo) / 2, 50), mixv(-a, WALL, t / g.end), t > g.end - big ? WALL : -INF)) : lo + min((up - lo) / 2, 8); }, at = (t, q) => { const h = [-cos(t), sin(t)], n = [sin(t), cos(t)]; return F(h[0], h[1], -h[0] * l / 2 + n[0] * T / 2, q - h[1] * l / 2 + n[1] * T / 2); };
  const A = span(22, u => { const f = at(0, y0(0)); f.c[0] += (1 - u) * (b + 60); return f; }), B = span(56, u => at(u * g.end, y0(u * g.end))), e = g.end, C = span(26, u => { const f = at(e, y0(e)), w = u * (l + far); f.c[0] -= cos(e) * w; f.c[1] += sin(e) * w; return f; }); return A.concat(B.slice(1), C.slice(1));
}
/* the lift: door hole, cabin y > 0, x from -w/2 to w/2 */
const LIFT = {
  go(o, s) {
    const X = min(o.dw, o.w), Z = min(o.dh, o.h); for (const k of WAYS) if (s[k[0]] <= o.d && s[k[1]] <= X && s[k[2]] <= Z) return { k, p: 0, a: 0 };
    for (const k of WAYS) { const L = s[k[0]], T = s[k[1]], V = s[k[2]]; if (T > X || V > o.d || V > o.dh) continue; const f = atan2(V, L) + acos(min(1, o.d / hypot(L, V))); if (f > TWO + big || L <= o.d) continue; // pushed in lying, raised while it goes in
      if (max(L * sin(f) + V * cos(f), f >= atan2(L, V) ? hypot(L, V) : 0) > o.h || -least(t => -(L * sin(t) - o.d * tan(t) + V / cos(t)), 0, min(f, TWO - 0.01), 40) > o.dh) continue; return { k, p: hypot(L, V) <= o.h ? TWO : min(TWO, f), a: 0, raise: f }; }
    for (const k of WAYS) { let a; if (s[k[2]] <= Z && (a = rectIn(s[k[0]], s[k[1]], o.d, X)) > 0) return { k, p: 0, a: 0, yaw: a }; if (s[k[1]] <= X && (a = rectIn(s[k[0]], s[k[2]], o.d, Z)) > 0) return { k, p: a, a: 0 }; if (s[k[0]] <= o.d && (a = rectIn(s[k[1]], s[k[2]], X, Z)) > 0) return { k, p: 0, a }; }
    const v = askew(s, [X, o.d, Z]); return v && { ...v, skew: true };
  },
  path(o, s, g) {
    if (g.raise !== undefined) { const k = g.k, L = s[k[0]], V = s[k[2]], at = f => tail(k, s, 0, 1, f, [0, o.d - L * cos(f) - 0.01, 0]), A = span(30, u => { const q = at(0); q.c[1] -= (1 - u) * (o.d + 85); return q; }), B = span(56, u => at(u * g.raise)); if (g.p > g.raise + 0.01) B.push(...span(14, u => { const f = mixv(g.raise, TWO, u); return tail(k, s, 0, 1, f, [0, mixv(o.d - L * cos(g.raise), o.d / 2 + V / 2, u) - 0.01 - L * 0, 0]); }).filter(q => ext(q, s, 1) / 2 + q.c[1] <= o.d && q.c[1] - ext(q, s, 1) / 2 >= -big)); return A.concat(B.slice(1)); }
    const q = pose(g.k, s, sin(g.yaw || 0), cos(g.yaw || 0), g.p, g.a, 0, 0, 0), e = ext(q, s, 1), z = q.c[2]; return span(64, u => ({ c: [0, mixv(-WALL - e / 2 - 80, o.d - e / 2 - max(0, min(4, (o.d - e) / 2)), min(1, u * 1.15)), z], R: q.R }));
  }
};
export const ext = (f, s, i) => abs(f.R[0][i]) * s[0] + abs(f.R[1][i]) * s[1] + abs(f.R[2][i]) * s[2];
/* a box in a box, turned in all directions at once: tries about 3,000 positions, then improves the best ones. What it finds is always true, because each position is tested exactly */
function askew(s, S) {
  const vol = s[0] * s[1] * s[2]; if (vol > S[0] * S[1] * S[2] || hypot(...s) > hypot(...S) + max(...s) || min(...s) > min(...S)) return null; const over = (k, y, p, a) => { const f = pose(k, s, sin(y), cos(y), p, a, 0, 0, 0); return max(ext(f, s, 0) - S[0], ext(f, s, 1) - S[1], ext(f, s, 2) - S[2]); }, top = [];
  for (const k of [WAYS[0], WAYS[1], WAYS[3]]) for (let y = 0; y < 12; y++) for (let p = 0; p < 12; p++) for (let a = 0; a < 7; a++) { const v = over(k, y / 11 * TWO, p / 11 * TWO, a / 6 * TWO); if (v < 14) top.push([v, k, y / 11 * TWO, p / 11 * TWO, a / 6 * TWO]); }
  top.sort((a, b) => a[0] - b[0]); for (const q of top.slice(0, 6)) { let [v, k, ...x] = q; for (let st = 0.09; st > 0.0004 && v > 0;) { let better = false; for (let i = 0; i < 3 && v > 0; i++) for (const d of [st, -st]) { const y = x.slice(); y[i] += d; const n = over(k, ...y); if (n < v - 1e-9) { v = n; x = y; better = true; } } if (!better) st /= 2; } if (v <= 0) return { k, yaw: x[0], p: x[1], a: x[2] }; } return null;
}
/* straight stairs: the floor before them is z = 0 for y < 0; they rise over RUN steps, then a landing */
const STAIRS = {
  go(o, s) { for (const flat of [true, false]) for (const k of WAYS) { const a = rectIn(s[k[1]], s[k[2]], o.w, flight(s[k[0]], o.c)); if (a < 0 || a === TWO || flat && a !== 0 || !stood(s[k[2]], s[k[0]], s[k[1]], o.c)) continue; return { k, a, p: SLOPE }; } return null; },
  path(o, s, g) {
    const k = g.k, L = s[k[0]], S = SLOPE, Y = RUN * STEP[0], q0 = pose(k, s, 0, 1, 0, g.a, 0, 0, 0), V = 2 * q0.c[2], x = o.w / 2, F = (p, y, z) => { const f = pose(k, s, 0, 1, p, g.a, x, y + (cos(p) * L - sin(p) * V) / 2, 0, false); f.c[2] = z + (sin(p) * L + cos(p) * V) / 2; return f; }; // y, z: the lowest point at the tail
    const foot = u => { const p = u * S; return F(p, -L * sin(S - p) / sin(S), 0); }, lim = over(L, V, o.c, INF), head = u => { const p = (1 - u) * S, [lo, hi] = lim(p), b = L - max(lo, min(hi, L * (1 - sin(p) / sin(S)))); return F(p, Y - b * cos(p), Y * tan(S) - b * sin(p)); }, len = Y / cos(S) - L, mid = span(30, u => F(S, mixv(0, len, u) * cos(S), mixv(0, len, u) * sin(S)));
    return span(12, u => F(0, -L - 60 * (1 - u), 0)).concat(span(30, foot).slice(1), mid.slice(1), span(48, head).slice(1), span(12, u => F(0, Y + 50 * u, Y * tan(S))).slice(1));
  }
};
/* stairs with a turn. First flight comes up along -x, landing 0 < x < e, second flight goes on to y > 0 (quarter turn) or back along +x (half turn) */
const TURN = {
  go(o, s) { let best = null, cost = 9; for (const k of WAYS) { const L = s[k[0]], V = s[k[2]], c0 = k[2] === 2 ? 0 : k[2] === 1 ? 1 : 2; if (c0 >= cost || s[k[1]] > o.w || V > flight(L, o.c) || !stood(V, L, s[k[1]], o.c)) continue; const P = [0]; for (const less of [0, 6, 14, 26, 42, 62]) { const f = lean(L, V, o.c - less); if (f > SLOPE) P.push(f); } P.forEach((p, i) => { const c = c0 + (p === TWO ? 0.8 : p ? 0.5 + i * 0.01 : 0); if (c < cost && this.can(o, s, k, p)) { best = { k, p, a: 0 }; cost = c; } }); } return best; },
  can(o, s, k, p) {
    const L = s[k[0]], T = s[k[1]], V = s[k[2]], S = SLOPE, tg = tan(S), A = o.w, B = o.e, c = o.c, l = L * cos(p) + V * sin(p), v = L * sin(p) + V * cos(p), D = o.back ? B : A; if (v > c || T > A || T > B && !o.back || o.back && hypot(l, T) > 2 * A + GAP) return false; // to turn right round, its diagonal must pass between the two outer walls
    if (!p) { const lim = over(L, V, c, B); if (least(x => { const q = lim(x); return q[1] - q[0]; }, 0, S) < 0) return false; }
    else if (least(x => { const z = -max(0, L * cos(x) - B) * tg, r = max(0, L * cos(x) + V * sin(x) - B); return min(c - z - L * sin(x) - V * cos(x) - max(0, V * sin(x) - B) * tg, c - r * tg - z - V * cos(x)); }, S, p) < 0) return false;
    if (least(bend(l, T, A, B), 0, TWO, 34) < 0) return false; if (least(t => c - v - (max(0, l * cos(t) + T * sin(t) - B) + (o.back ? 0 : max(0, l * sin(t) - A + T * cos(t)))) * tg, 0, TWO, 40) < 0) return false;
    const on = onto(L, V, D); return least(x => roof(L, V, c, x, on(x)), p ? S : 0, p || S) >= 0;
  },
  path(o, s, g) {
    const { k, p } = g, L = s[k[0]], T = s[k[1]], V = s[k[2]], S = SLOPE, tg = tan(S), A = o.w, B = o.e, D = o.back ? B : A, l = L * cos(p) + V * sin(p), out = [], yb = -A + T / 2, add = f => out.push(f), run = L + 60, last = () => out[out.length - 1]; // yb: middle of the box while it keeps to the outer wall
    const to = (f, n) => { const e = last(); if (hypot(...f.c.map((v, i) => v - e.c[i])) > 0.5) span(n, u => u && u < 1 && add({ c: e.c.map((v, i) => mixv(v, f.c[i], u)), R: e.R })); add(f); };
    if (!p) { const lim = over(L, V, o.c, B), piv = (x, m = 0) => { const [lo, hi] = lim(x), e = L - max(lo, min(hi, B)) + m; return tail(k, s, -1, 0, x, [B + e * cos(x), yb, -e * sin(x)]); }; span(20, u => add(piv(S, run * (1 - u)))); span(30, u => u && add(piv(S * (1 - u)))); }
    else { const up = x => tail(k, s, -1, 0, x, [L * cos(x), yb, -max(0, L * cos(x) - B) * tg]), r = max(B, L * cos(S)), X = span(60, u => mixv(S, p, u)); if (B < L && acos(B / L) > S && acos(B / L) < p) X.push(acos(B / L)); X.sort((a, b) => a - b); span(20, u => { const m = run * (1 - u); add(tail(k, s, -1, 0, S, [r + cos(S) * m, yb, -(r - B) * tg - sin(S) * m])); }); to(up(S), 6); X.slice(1).forEach(x => add(up(x))); }
    /* on the landing: the front left corner at x = 0, the tail at the back wall */
    const at = (t, sg) => { const h = [-cos(t), sin(t)], n = [sin(t), cos(t)], y0 = l * sin(t) - A, x = -h[0] * l / 2 + n[0] * T / 2, y = y0 - h[1] * l / 2 + n[1] * T / 2; return sg ? pose(k, s, cos(t), sin(t), p, 0, x, GAP - y, max(0, l * cos(t) + T * sin(t) - B) * tg) : pose(k, s, h[0], h[1], p, 0, x, y, o.back ? 0 : max(0, y0 + T * cos(t)) * tg); };
    to(at(0), 8); span(44, u => u && add(at(u * TWO))); if (o.back) { to(at(TWO, 1), 8); span(44, u => u && add(at((1 - u) * TWO, 1))); }
    /* and up the second flight */
    const [hx, hy] = o.back ? [1, 0] : [0, 1], on = onto(L, V, D), put = x => { const [d, z] = on(x); return tail(k, s, hx, hy, x, o.back ? [B + d, GAP + A - T / 2, z] : [T / 2, d, z]); };
    to(put(p), 9); span(p > 1 ? 50 : 28, u => u && add(put(mixv(p, S, u)))); const f = last(); span(14, u => u && add({ c: [f.c[0] + hx * cos(S) * run * u, f.c[1] + hy * cos(S) * run * u, f.c[2] + sin(S) * run * u], R: f.R })); return out;
  }
};
/* no jumps: where two frames are far apart, the way between them is filled in, so that it is seen and tested as well */
const fill = F => F.flatMap((f, i) => { if (!i) return [f]; const e = F[i - 1], n = min(60, Math.ceil(hypot(...f.c.map((v, j) => v - e.c[j])) / 14)); if (n < 2) return [f]; const out = []; for (let k = 1; k < n; k++) { const u = k / n, m = f.R.map((r, a) => r.map((v, b) => mixv(e.R[a][b], v, u))), nm = v => { const l = hypot(...v); return v.map(x => x / l); }, a = nm(m[0]), d = dot(a, m[1]), b = nm(m[1].map((v, j) => v - d * a[j])), z = cross(a, b); out.push({ c: f.c.map((v, j) => mixv(e.c[j], v, u)), R: [a, b, dot(z, m[2]) < 0 ? z.map(v => -v) : z] }); } return out.concat(f); });
const DO = { door: OPEN, low: { go: OPEN.go, path: (o, s, g) => OPEN.path(o, s, g, 60) }, corner: { go: (o, s) => round(o, s, false), path: (o, s, g) => roundPath(o, s, g, false) }, side: { go: (o, s) => round(o, s, true), path: (o, s, g) => roundPath(o, s, g, true) }, lift: LIFT, stairs: STAIRS, turn: TURN };
export const go = (o, s) => DO[o.kind].go(o, s);

/* ---------- walls as solids, to play a movement through ---------- */
const block = (x0, x1, y0, y1, z0, z1, tag) => ({ tag, v: [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => [x, y, z]))), n: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], e: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
/* a flat shape in the (axis, z) plane, drawn out along the other axis from a to b */
const prism = (ax, pts, a, b, tag) => { const put = (u, z, w) => ax ? [w, u, z] : [u, w, z], n = [put(0, 0, 1)], e = [put(0, 0, 1)]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = hypot(q[0] - p[0], q[1] - p[1]); e.push(put((q[0] - p[0]) / l, (q[1] - p[1]) / l, 0)); n.push(put((q[1] - p[1]) / l, (p[0] - q[0]) / l, 0)); }); return { tag, v: pts.flatMap(p => [put(p[0], p[1], a), put(p[0], p[1], b)]), n, e }; };
export function solids(o) {
  const I = INF, S = SLOPE, tg = tan(S), floor = block(-I, I, -I, I, -I, 0, 'floor');
  if (o.kind === 'door' || o.kind === 'low') { const t = o.kind === 'low' ? 60 : WALL; return [floor, block(-I, 0, 0, t, -I, I, 'w'), block(o.w, I, 0, t, -I, I, 'w'), block(0, o.w, 0, t, o.h, I, 'h')]; }
  if (o.kind === 'corner') return [floor, block(-I, 0, -I, I, -I, I, 'b'), block(0, I, -I, -o.a, -I, I, 'a'), block(o.b, I, 0, I, -I, I, 'in'), block(-I, I, -I, I, o.h, I, 'h')];
  if (o.kind === 'side') return [floor, block(-I, 0, -I, WALL, -I, I, 'w'), block(0, I, -I, -o.a, -I, I, 'a'), block(o.w, I, 0, WALL, -I, I, 'w'), block(0, o.w, 0, WALL, o.h, I, 'h'), block(-I, I, -I, I, o.c, I, 'c')];
  if (o.kind === 'lift') { const x = o.dw / 2, w = o.w / 2; return [floor, block(-I, -x, -WALL, 0, -I, I, 'dw'), block(x, I, -WALL, 0, -I, I, 'dw'), block(-x, x, -WALL, 0, o.dh, I, 'dh'), block(-I, -w, 0, I, -I, I, 'w'), block(w, I, 0, I, -I, I, 'w'), block(-w, w, o.d, I, -I, I, 'd'), block(-I, I, 0, I, o.h, I, 'h')]; }
  if (o.kind === 'stairs') { const Y = RUN * STEP[0], Z = Y * tg; return [block(-I, I, -I, 0, -I, 0, 'floor'), prism(1, [[0, 0], [Y, Z], [Y, -I], [0, -I]], -I, I, 'floor'), block(-I, I, Y, I, -I, Z, 'floor'), block(-I, 0, -I, I, -I, I, 'w'), block(o.w, I, -I, I, -I, I, 'w'), block(-I, I, -I, 0, o.c, I, 'c'), prism(1, [[0, o.c], [Y, Z + o.c], [Y, I], [0, I]], -I, I, 'c'), block(-I, I, Y, I, Z + o.c, I, 'c')]; }
  const { w: A, e: B, c } = o, far = 1200, top = A + GAP, out = [block(-I, 0, -I, I, -I, I, 'e'), block(0, I, -I, -A, -I, I, 'w'), prism(0, [[B, 0], [B + far, -far * tg], [B + far, -I], [B, -I]], -A, 0, 'floor'), prism(0, [[B, c], [B + far, c - far * tg], [B + far, I], [B, I]], -A, 0, 'c')];
  if (o.back) out.push(block(0, B, -A, top, -I, 0, 'floor'), block(0, B, -A, top, c, I, 'c'), block(0, I, top, I, -I, I, 'w'), block(B, I, 0, GAP, -I, I, 'in'), prism(0, [[B, 0], [B + far, far * tg], [B + far, -I], [B, -I]], GAP, top, 'floor'), prism(0, [[B, c], [B + far, c + far * tg], [B + far, I], [B, I]], GAP, top, 'c'));
  else out.push(block(0, B, -A, 0, -I, 0, 'floor'), block(0, B, -A, 0, c, I, 'c'), block(B, I, 0, I, -I, I, 'in'), prism(1, [[0, 0], [far, far * tg], [far, -I], [0, -I]], 0, B, 'floor'), prism(1, [[0, c], [far, c + far * tg], [far, I], [0, I]], 0, B, 'c')); return out;
}
/* the widest gap between a box in a frame and a solid along any direction that can separate them: { gap (negative: they overlap by this much), axis from the solid to the box } */
export function apart(f, s, q) {
  let gap = -Infinity, axis = null; const c = f.c, try1 = a => { const l = hypot(a[0], a[1], a[2]); if (l < 1e-6) return; let lo = Infinity, hi = -Infinity; for (const v of q.v) { const d = a[0] * v[0] + a[1] * v[1] + a[2] * v[2]; if (d < lo) lo = d; if (d > hi) hi = d; } const m = dot(a, c), r = (abs(dot(a, f.R[0])) * s[0] + abs(dot(a, f.R[1])) * s[1] + abs(dot(a, f.R[2])) * s[2]) / 2, u = (m - r - hi) / l, d = (lo - m - r) / l; if (u > gap) { gap = u; axis = a; } if (d > gap) { gap = d; axis = a.map(v => -v); } };
  for (const n of q.n) { try1(n); if (gap > 0) return { gap, axis }; } for (const r of f.R) { try1(r); if (gap > 0) return { gap, axis }; } for (const e of q.e) for (const r of f.R) { try1(cross(e, r)); if (gap > 0) return { gap, axis }; } return { gap, axis };
}
/* the first frame that touches a wall: { i, tag } or null. Floors only count when asked, a drawn piece is always lifted onto them */
export function hits(F, s, Q, tol = 0.05, floors = false) { const M = Q.filter(q => floors || q.tag !== 'floor'); for (let i = 0; i < F.length; i++) for (const q of M) if (apart(F[i], s, q).gap < -tol) return { i, tag: q.tag }; return null; }

/* ---------- the answer ---------- */
/* one obstacle: state fits | tight | no; air = most cm that stay free on every side (negative: does not go); lack = the one size that is missing least;
   way = how it is turned; frames = the movement, stop = where it gets stuck */
export function pass(o, piece, want = 3) {
  const s = piece.map(v => max(1, v)), f = m => go(o, grow(s, m)); let g = f(want), m = want, state = 'fits';
  if (g) { let lo = want, hi = want + 12; if (f(hi)) lo = hi; else for (let i = 0; i < 8; i++) { const x = (lo + hi) / 2; if (f(x)) lo = x; else hi = x; } m = lo; }
  else { let lo = -min(...s) / 2 + 0.6, hi = want; g = f(lo); if (!g) { lo = -max(...s) / 2; g = f(lo); } for (let i = 0; i < 12; i++) { const x = (lo + hi) / 2, q = f(x); if (q) { lo = x; g = q; } else hi = x; } m = lo; state = m > -0.02 ? 'tight' : 'no'; }
  const used = min(m, want), r = { state, air: m, want, way: g && how(g), lack: null, frames: [], stop: null }; if (state === 'no') r.lack = lack(o, s, -2 * m); if (!g) return r;
  const b = grow(s, used); r.frames = fill(DO[o.kind].path(o, b, g)); if (state === 'no') { for (const q of r.frames) q.c[2] += (ext(q, s, 2) - ext(q, b, 2)) / 2; r.stop = hits(r.frames, s, solids(o), 0.4) || { i: 0, tag: 'stand' }; } return r;
}
/* what would do: one size of the place larger, or one size of the piece smaller. key = that size of the place, or 0 1 2 = that size of the piece; cm = how much. The smaller of the two leads, the other is told as well */
function lack(o, s, thick) {
  const seek = (hi, f) => { if (!f(hi)) return Infinity; let lo = 0; while (hi - lo > 0.06) { const x = (lo + hi) / 2; if (f(x)) hi = x; else lo = x; } return hi; }, least1 = (keys, f) => { let best = null; for (const [k, top] of keys) { const cm = seek(top, x => f(k, x)); if (cm < Infinity && (!best || cm < best.cm - 0.3)) best = { key: k, cm }; } return best; };
  const place = least1(Object.keys(SIZES[o.kind]).map(k => [k, 220]), (k, x) => go({ ...o, [k]: o[k] + x }, s)), piece = least1([0, 1, 2].map(i => [i, s[i] - 1]), (i, x) => go(o, s.map((v, j) => j === i ? v - x : v))), lead = !place ? piece : !piece || place.cm <= piece.cm + 0.5 ? place : piece; return { ...(lead && lead.cm <= max(thick * 2.2, 12) ? lead : { key: '', cm: thick }), place, piece }; // no single size would do: then what is missing on all of them
}
/* in words for the person: up = which side points up (2 as it stands, 1 on its back, 0 on end), tilt = degrees, turn = it is turned on the way */
function how(g) { const up = g.p > TWO - 0.02 ? g.k[0] : g.k[2], deg = v => Math.round(v / RAD); return { up, k: g.k, tilt: g.a > 0.02 && g.a < TWO - 0.02 ? deg(g.a) : 0, lean: g.p > 0.02 && g.p < TWO - 0.02 ? deg(g.p) : 0, yaw: g.yaw ? deg(g.yaw) : 0, raise: g.raise !== undefined, slide: !!g.slide, skew: !!g.skew }; }
const RANK = { fits: 0, tight: 1, no: 2 };
/* the whole way: the worst place decides; of two equal ones the tighter */
export function way(list, piece, want = 3) { const all = list.map(o => pass(o, piece, want)); let at = -1; all.forEach((r, i) => { if (at < 0 || RANK[r.state] > RANK[all[at].state] || RANK[r.state] === RANK[all[at].state] && r.air < all[at].air - 0.01) at = i; }); return { all, at, state: at < 0 ? 'none' : all[at].state }; }
/* the largest box side that still passes everywhere, the other two as they are */
export function largest(list, piece, i, want = 3, top = 400) { let lo = 0, hi = top; const f = v => { const s = piece.slice(); s[i] = v; return list.every(o => go(o, grow(s, want))); }; if (!f(1)) return 0; if (f(top)) return top; while (hi - lo > 0.02) { const m = (lo + hi) / 2; if (f(m)) lo = m; else hi = m; } return Math.floor(lo + 0.03); }
export { grow };

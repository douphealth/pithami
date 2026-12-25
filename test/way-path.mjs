/* Will it come in? The quick sums of js/path.js against slower methods that know nothing of them:
   1. every "yes" is played frame by frame (and between the frames) through the walls, twice: with solid walls, and with thousands of points on the skin of the box against the plain description of the free space
   2. door: every angle in steps of a tenth of a degree   3. corner: a search over all places and angles of a rectangle on the floor
   4. cases worked out by hand, also ones where the answer is no.   node test/way-path.mjs [cases per kind] [start number] [one kind] */
import { SIZES, KINDS, SLOPE, STEP, RUN, WALL, usual, pass, way, go, rectIn, solids, apart, largest, grow } from '../site/js/path.js';
const N = +process.argv[2] || 300; let seed = +process.argv[3] || 20261224; const ONLY = process.argv[4]; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, R = (a, b) => a + (b - a) * rnd();
let bad = 0, good = 0; const ok = (c, m) => { if (c) good++; else { bad++; if (bad < 40) console.log('  WRONG  ' + m); } };
const { min, max, abs, sin, cos, tan, hypot, PI } = Math, T0 = Date.now(), GAP = 4, tg = tan(SLOPE);

/* ---------- the free space, written down a second time: how deep is this point inside a wall? 0 = free ---------- */
const depth = {
  door: (o, x, y, z) => z < 0 ? -z : y > 0 && y < WALL ? max(0, min(max(-x, x - o.w, z - o.h), y, WALL - y)) : 0,
  low: (o, x, y, z) => z < 0 ? -z : y > 0 && y < 60 ? max(0, min(max(-x, x - o.w, z - o.h), y, 60 - y)) : 0,
  corner: (o, x, y, z) => max(0, -z, z - o.h, -x, -o.a - y, min(x - o.b, y)),
  side: (o, x, y, z) => max(0, -z, z - o.c, -o.a - y, y < 0 ? 0 : y < WALL ? min(y, max(-x, x - o.w, z - o.h)) : 0, y < WALL ? min(-x, y + 1e9) : 0),
  lift: (o, x, y, z) => max(0, -z, y > 0 ? max(min(y, max(abs(x) - o.w / 2, z - o.h)), y - o.d) : y > -WALL ? min(-y, y + WALL, max(abs(x) - o.dw / 2, z - o.dh)) : 0),
  stairs: (o, x, y, z) => { const f = y < 0 ? 0 : min(y, RUN * STEP[0]) * tg; return max(0, -x, x - o.w, min(f - z, 1e9), z - f - o.c); },
  turn: (o, x, y, z) => { const A = o.w, B = o.e; if (o.back) { const side = max(0, min(x - B, y, GAP - y)), f = x <= B ? 0 : (y < GAP / 2 ? -1 : 1) * (x - B) * tg; return max(0, -x, -A - y, y - A - GAP, side, side ? 0 : max(f - z, z - f - o.c)); } const inn = max(0, min(x - B, y)); const f = y > 0 ? y * tg : x > B ? -(x - B) * tg : 0; return max(0, -x, -A - y, inn, inn ? 0 : max(f - z, z - f - o.c)); }
};
/* points on the skin of a box: a net on each face */
function skin(s, n) { const p = []; for (let ax = 0; ax < 3; ax++) { const b = (ax + 1) % 3, c = (ax + 2) % 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (const e of [-0.5, 0.5]) { const v = [0, 0, 0]; v[ax] = e * s[ax]; v[b] = (i / n - 0.5) * s[b]; v[c] = (j / n - 0.5) * s[c]; p.push(v); } } return p; }
const at = (f, v) => [0, 1, 2].map(i => f.c[i] + f.R[0][i] * v[0] + f.R[1][i] * v[1] + f.R[2][i] * v[2]);
const mid = (f, g) => { const c = f.c.map((v, i) => (v + g.c[i]) / 2), m = f.R.map((r, i) => r.map((v, j) => v + g.R[i][j])), nm = v => { const l = hypot(...v); return v.map(x => x / l); }, a = nm(m[0]), d = a[0] * m[1][0] + a[1] * m[1][1] + a[2] * m[1][2], b = nm(m[1].map((v, i) => v - d * a[i])); return { c, R: [a, b, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]] }; };
/* how deep the worst point of a whole movement is inside a wall; between = also half way between the frames */
function play(o, s, F) {
  const Q = solids(o), P = skin(s, 9), D = depth[o.kind]; let solid = 0, point = 0, jump = 0, where = ''; const test = (f, i) => { for (const q of Q) { const v = -apart(f, s, q).gap; if (v > solid) { solid = v; where = i + '/' + F.length + ' ' + q.tag; } } for (const p of P) { const v = D(o, ...at(f, p)); if (v > point) point = v; } };
  F.forEach((f, i) => { test(f, i); if (i) { const g = F[i - 1]; jump = max(jump, hypot(...f.c.map((v, j) => v - g.c[j]))); test(mid(g, f), i - 0.5); } }); return { solid, point, jump, where };
}
/* ---------- 1. random pieces and places ---------- */
const piece = () => { const k = rnd(); return k < 0.3 ? [R(120, 290), R(60, 115), R(55, 105)] : k < 0.5 ? [R(60, 220), R(30, 65), R(120, 240)] : k < 0.7 ? [R(120, 205), R(10, 35), R(60, 200)] : k < 0.85 ? [R(50, 110), R(50, 110), R(60, 200)] : [R(20, 260), R(20, 160), R(20, 230)]; };
const place = kind => { const o = { kind }; for (const k in SIZES[kind]) { const [lo, hi, u] = SIZES[kind][k]; o[k] = max(lo, min(hi, u * R(0.72, 1.55))); } if (kind === 'turn') o.back = rnd() < 0.5; if (kind === 'side') { o.c = max(o.c, o.h + 5); } if (kind === 'lift') { o.dw = min(o.dw, o.w); o.dh = min(o.dh, o.h); } return o; };
const TOL = 0.35; let yes = 0, all = 0;
for (const kind of ONLY ? [ONLY] : KINDS) {
  let y = 0, worstS = 0, worstP = 0, t = Date.now(); const ways = {};
  for (let i = 0; i < N; i++) {
    const o = place(kind), s = piece(), r = pass(o, s, 0); all++; for (let j = 1; j < r.frames.length; j++) { const d = hypot(...r.frames[j].c.map((v, q) => v - r.frames[j - 1].c[q])); if (!(d < 15)) { ok(0, kind + ' ' + r.state + ': the movement jumps ' + d + ' cm ' + JSON.stringify(o) + s); break; } } if (r.state === 'no') { ok(r.lack && r.lack.cm > 0, kind + ' no without a number'); continue; } y++; yes++; const key = 'up' + r.way.up + (r.way.lean ? ' lean' : '') + (r.way.tilt ? ' tilt' : '') + (r.way.raise ? ' raise' : '') + (r.way.skew ? ' skew' : ''); ways[key] = (ways[key] || 0) + 1;
    const p = play(o, s, r.frames); worstS = max(worstS, p.solid); worstP = max(worstP, p.point); const txt = JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v) + ' ' + s.map(v => v.toFixed(1)) + ' ' + key + ' ' + r.way.k;
    ok(p.solid <= TOL, `${txt} goes ${p.solid.toFixed(2)} cm into a wall (${p.where})`); ok(p.point <= TOL, `${txt} point ${p.point.toFixed(2)} cm inside a wall`); ok(r.frames.length > 20, txt + ' no movement');
  }
  console.log(`${kind.padEnd(7)} ${N} cases, ${y} yes; deepest in a wall ${worstS.toFixed(2)} (solid) ${worstP.toFixed(2)} (points) cm; ${Date.now() - t} ms; ${Object.entries(ways).map(([k, v]) => k + ' ' + v).join(', ')}`);
}
console.log(`${all} random cases, ${yes} yes, all of them played through the walls`);

/* ---------- 2. door: every angle, slowly ---------- */
{ let y = 0, miss = 0; for (let i = 0; i < 3000; i++) { const p = R(20, 260), q = R(20, 200), W = R(50, 200), H = R(120, 260), fast = rectIn(p, q, W, H) >= 0; let slow = false; for (let a = 0; a <= 900 && !slow; a++) { const t = a * PI / 1800; slow = p * cos(t) + q * sin(t) <= W + 0.02 && p * sin(t) + q * cos(t) <= H + 0.02; } y += fast; ok(!fast || slow, `door ${p.toFixed(1)}x${q.toFixed(1)} in ${W.toFixed(1)}x${H.toFixed(1)}: quick yes, slow no`); if (slow && !fast) miss++; } console.log(`door by all angles: 3000 cases, ${y} yes, slow yes but quick no: ${miss} (edge of 0.02 cm)`); }

/* ---------- 3. corner: search over all places and angles ---------- */
function search(L, T, a, b, step, turns) { // rectangle L x T, from far in the corridor (x large) to far up (y large)
  const X = b + L + 20, Y = L + 20, nx = Math.ceil((X + 0) / step), ny = Math.ceil((Y + a) / step), nt = turns, seen = new Uint8Array(nx * ny * nt), id = (i, j, t) => (t * ny + j) * nx + i;
  const free = (x, y, t) => { const c = abs(cos(t)), s = abs(sin(t)), ex = (L * c + T * s) / 2, ey = (L * s + T * c) / 2; if (x - ex < 0 || y - ey < -a) return false; const co = cos(t), si = sin(t); /* the inner block x > b, y > 0 against a turned rectangle */ if (x + ex <= b || y + ey <= 0) return true; const dx = b - x, dy = 0 - y, u = [dx * co + dy * si, -dx * si + dy * co]; const far = (vx, vy, h) => (vx >= 0 && vy >= 0 ? dx * vx + dy * vy : -Infinity) >= h; return far(co, si, L / 2) || far(-co, -si, L / 2) || far(-si, co, T / 2) || far(si, -co, T / 2) || (u, false); };
  const px = i => (i + 0.5) * step, py = j => -a + (j + 0.5) * step, pt = t => t * PI / nt, st = []; for (let j = 0; j < ny; j++) { const x = px(nx - 1); if (free(x, py(j), 0)) { const k = id(nx - 1, j, 0); seen[k] = 1; st.push([nx - 1, j, 0]); } }
  while (st.length) { const [i, j, t] = st.pop(); if (py(j) > Y - step * 2 && t === nt / 2) return true; for (const [di, dj, dt] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const I = i + di, J = j + dj, K = (t + dt + nt) % nt; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; const k = id(I, J, K); if (seen[k]) continue; if (free(px(I), py(J), pt(K))) { seen[k] = 1; st.push([I, J, K]); } } } return false;
}
{ let y = 0, miss = 0, n = 0; const t = Date.now(); while (n < 260 && Date.now() - t < 25000) { n++; const a = R(70, 190), b = R(70, 190), L = R(90, 280), T = R(25, 100), fast = !!go({ kind: 'corner', a, b, h: 1 + 50 }, [L, T, 50]) , slow = search(L - 5, T - 5, a, b, 2.5, 90), tight = search(L, T, a, b, 2.5, 90); y += fast; ok(!fast || slow, `corner ${a.toFixed(0)}/${b.toFixed(0)}: ${L.toFixed(0)}x${T.toFixed(0)} quick yes, slow no`); if (tight && !fast) miss++; } console.log(`corner by search: ${n} cases, ${y} yes, slow yes but quick no: ${miss}; ${Date.now() - t} ms`); }

/* ---------- 4. by hand ---------- */
const near = (a, b, e, m) => ok(abs(a - b) <= e, `${m}: ${a} instead of ${b}`), is = (r, st, m) => ok(r.state === st, `${m}: ${r.state} instead of ${st}`);
const door = (w, h) => ({ kind: 'door', w, h });
is(pass(door(80, 200), [200, 90, 74], 3), 'fits', 'sofa 74 high goes on its back: 74 + 3 + 3 = 80'); is(pass(door(80, 200), [200, 90, 75], 3), 'tight', 'with 75 only 2.5 cm stay free');
is(pass(door(80, 200), [200, 90, 85], 0), 'no', 'sofa 90 x 85 through 80'); near(pass(door(80, 200), [200, 90, 85], 0).lack.cm, 5, 0.3, 'five cm of door are missing');
is(pass(door(80, 200), [180, 200, 10], 0), 'fits', 'mattress on its side'); is(pass(door(70, 190), [90, 60, 200], 0), 'fits', 'wardrobe lying'); ok(rectIn(15, 205, 90, 200) > 0, 'a panel 205 high, 15 thick leans through 90 x 200 (at 20 degrees: 197.8 high, 84.2 wide)'); ok(rectIn(15, 205, 60, 200) < 0, 'and not through 60 x 200 (needs 17.5 degrees, then 76 wide)');
/* two corridors of 100: the longest thin stick is (100^(2/3)*2)^(3/2) = 282.8 */
ok(go({ kind: 'corner', a: 100, b: 100, h: 250 }, [281, 0.6, 0.6]), 'stick of 281 round 100/100'); near(largest([{ kind: 'corner', a: 100, b: 100, h: 100 }], [1, 0.1, 99.9], 0, 0, 400), 282, 1.5, 'the longest stick at 100/100');
/* at 45 degrees: length L, depth T need L/2 + T <= (a+b)/2*sqrt2 : 100/100, T 60 -> L = 162.8 */
near(largest([{ kind: 'corner', a: 100, b: 100, h: 100 }], [1, 60, 95], 0, 0, 400), 162, 1.2, 'sofa 60 deep at 100/100');
is(pass({ kind: 'corner', a: 90, b: 90, h: 250 }, [240, 95, 85], 0), 'no', 'sofa 240 x 95 x 85 lying round 90/90');
is(pass({ kind: 'corner', a: 100, b: 100, h: 250 }, [200, 90, 80], 0), 'fits', 'sofa 200 stands on end round the corner'); ok(pass({ kind: 'corner', a: 100, b: 100, h: 250 }, [200, 90, 80], 0).way.up === 0, 'on end'); is(pass({ kind: 'corner', a: 100, b: 100, h: 218 }, [205, 90, 80], 0), 'no', 'not under 218: to stand it up takes 220'); is(pass({ kind: 'corner', a: 100, b: 100, h: 221 }, [205, 90, 80], 0), 'fits', 'under 221 it goes');
/* the lift: 8 persons 110 x 140 x 215, door 80 x 200 */
const lift = usual('lift'); is(pass(lift, [130, 75, 80], 0), 'fits', 'into the lift as it stands'); is(pass(lift, [195, 78, 60], 0), 'fits', 'raised in the lift'); is(pass(lift, [240, 90, 85], 0), 'no', 'a three-seater does not go into the usual lift'); is(pass({ ...lift, h: 190, dh: 190 }, [205, 60, 20], 0), 'fits', 'leaning in a low lift'); is(pass(lift, [245, 10, 10], 0), 'fits', 'a long parcel from corner to corner'); ok(pass(lift, [245, 10, 10], 0).way.skew || pass(lift, [245, 10, 10], 0).way.lean, 'askew'); is(pass(lift, [290, 10, 10], 0), 'no', 'longer than the longest diagonal, 279');
is(pass(usual('stairs'), [220, 85, 80], 0), 'fits', 'sofa up the straight stairs'); is(pass(usual('stairs'), [220, 95, 92], 0), 'no', 'too wide for 90'); is(pass({ kind: 'low', w: 110, h: 100 }, [200, 80, 105], 0), 'fits', 'under the low ceiling on its back'); is(pass({ kind: 'low', w: 70, h: 100 }, [200, 80, 105], 0), 'no', 'under the low ceiling');
is(pass({ kind: 'turn', w: 78, e: 152, c: 130, back: true }, [146, 76, 76], 0), 'no', 'turning back between walls 160 apart with a diagonal of 164.6'); is(pass({ kind: 'turn', w: 82, e: 152, c: 200, back: true }, [146, 76, 76], 0), 'fits', 'and between walls 168 apart');
is(pass(usual('turn'), [90, 45, 80], 0), 'fits', 'chest of drawers over the landing'); is(pass(usual('turn'), [290, 95, 100], 0), 'no', 'big sofa over the landing');
{ const w = way([door(90, 200), { kind: 'corner', a: 95, b: 90, h: 240 }, usual('stairs')], [230, 92, 84], 3); ok(w.at === 1 && w.state === 'no', 'the worst place is named: ' + w.at + ' ' + w.state); ok(w.all[1].stop, 'the place where it gets stuck is known'); }
{ const a = pass(door(80, 200), [200, 70, 60], 3), b = pass(door(80, 200), [200, 70, 60], 8); ok(a.state === 'fits', 'with 3 cm of air'); near(a.air, 10, 0.2, 'air at the door 80 for 60'); ok(b.state === 'fits' && b.want === 8, 'with 8 cm of air'); is(pass(door(80, 200), [200, 90, 78], 3), 'tight', '78 through 80 is tight'); }
near(largest([door(80, 200)], [200, 90, 80], 2, 3), 74, 0.6, 'largest height through 80 with 3 cm each side');
/* more air never helps, a larger place never hurts */
for (let i = 0; i < 700; i++) { const o = place(KINDS[i % KINDS.length]), s = piece(); if (!go(o, s)) { ok(!go(o, grow(s, 2)), 'more air helps? ' + JSON.stringify(o) + s); } else { const q = { ...o }; for (const k in SIZES[o.kind]) q[k] = o[k] + 8; const l = go(q, s); if (!l) { bad++; console.log('  larger place, no longer goes', JSON.stringify(o), s.map(v => v.toFixed(1)) + ''); } else good++; } }
console.log(`${good} checks right, ${bad} wrong, ${((Date.now() - T0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);

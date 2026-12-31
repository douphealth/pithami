/* From aims to a room: the maths of measuring with the phone in the hand. No page, no camera, no sensors in here.
   An aim is one tap: { k, i, yaw, el, t, turn, run, sd, o, way }
     k    'c' floor corner i, 't' ceiling corner i, 's' a spot at the foot of wall i (wall i runs from corner i to the next one), 'e' a spot where wall i meets the ceiling,
          'b' the lower and 'd' the upper corner of the door that gives the scale,
          'w' wall i as the phone has found it by itself: p [x, y] its middle and n [x, y] square to it, instead of yaw and el (only in the real-room way)
     yaw  where the camera looks, seen from above, clockwise, 0 = up the page;  el = up from level. Radians.
     t    seconds, turn = how far the phone has turned since the start (radians, with its sign), run = 0, 1, .. new after every interruption
     o    [x, y, height] of the lens in cm, only in the real-room way; way = cm the phone has travelled so far
   settle(aims, n, o) → the room with an honest ±.  How:
     Everything that is not known exactly is an unknown with a usual value and a spread: how high the phone is held, how crooked camera and tilt sensor sit in this phone,
     how far the phone swings round the body, how the turn sensor drifts. All aims, all right angles and all these usual values are fitted together (least squares),
     each with its real error. An error in the angle down moves a far corner much more than a near one, and the fit knows it. The same sums give the ±. */
import { solve } from './three/base.js';

const RAD = Math.PI / 180, TAU = 2 * Math.PI;
export const wrap = a => a - TAU * Math.round(a / TAU), way2 = yaw => [Math.sin(yaw), -Math.cos(yaw)], yawOf = (x, y) => Math.atan2(x, -y);
const hyp = Math.hypot, dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]), sq = v => v * v;

/* usual value and spread. cm, degrees, per cent, degrees a minute. Where the numbers come from stands in REPORT.md.
   arm: how far in front of the axis that the body turns about lies the point which all lines of sight go through. The lens is 20 to 60 cm in front of that axis; as far as the phone swings round the eyes,
   that point moves back towards them (10 cm), as far as it only tilts in the hands, it is the lens itself. H: the height of the same point */
export const USUAL = { H: [149, 12], top: [265, 28], tilt: [0, 0.95], arm: [28, 12], gain: [0, 1], drift: [0, 1.2], metre: [0, 1.2], floor: [0, 1], turned: [0, 0.5] };
/* the eyes of a standing person with shoes, and the phone lower than that, the elbows against the body: [cm, ±] */
export const eyesOf = body => [body * 0.936 - 12, 10];
/* one aim: hand and eye (degrees), the body that sways (cm) */
const HAND = 0.34, SWAY = 4, BOB = 2.6, HAND_AR = 0.26, SWAY_AR = 1.1, UP = 5, SQUARE = 0.15, RECESS = 4, SURE = 1.75, CORNER = 1.3, FACE = 1.6, FACET = 0.6;
/* UP: the arms go up to aim at the ceiling. CORNER: how far two real corners are from sharp and square. FACE, FACET: cm and degrees that a wall found by the phone is off */

/* ---------- least squares: f(x) gives a list of errors, each divided by its spread ---------- */
export function least(f, x, rounds = 40) {
  let r = f(x), E = r.reduce((s, v) => s + v * v, 0), mu = 1e-3, N = null; const n = x.length, e = 1e-4;
  const slopes = () => { const J = x.map((v, j) => { const y = x.slice(); y[j] += e; const q = f(y); for (let i = 0; i < q.length; i++) q[i] = (q[i] - r[i]) / e; return q; }); return J; };
  const square = J => J.map((p, a) => J.map((q, b) => { if (b < a) return 0; let s = 0; for (let i = 0; i < p.length; i++) s += p[i] * q[i]; return s; })), full = M => { for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) M[a][b] = M[b][a]; return M; };
  for (let k = 0; k < rounds; k++) {
    const J = slopes(), g = J.map(p => { let s = 0; for (let i = 0; i < p.length; i++) s -= p[i] * r[i]; return s; }); N = full(square(J)); let better = 0;
    for (let q = 0; q < 9; q++) { const d = solve(N.map((row, i) => row.map((v, j) => i === j ? v * (1 + mu) + 1e-9 : v)), g); if (!d || d.some(v => !Number.isFinite(v))) { mu *= 10; continue; } const y = x.map((v, i) => v + d[i]), s = f(y), F = s.reduce((p, v) => p + v * v, 0); if (F < E) { better = E - F; x = y; r = s; E = F; mu = Math.max(1e-7, mu / 6); break; } mu *= 5; }
    if (better < 1e-5 * (1 + E)) break;
  }
  N = full(square(slopes())); return { x, E, r, N };
}
function inverse(N) { const n = N.length, A = N.map((r, i) => [...r.map((v, j) => i === j ? v + 1e-9 : v), ...r.map((_, j) => i === j ? 1 : 0)]); for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; [A[c], A[p]] = [A[p], A[c]]; const k = A[c][c] || 1e-12; for (let j = c; j < 2 * n; j++) A[c][j] /= k; for (let i = 0; i < n; i++) if (i !== c && A[i][c]) { const q = A[i][c]; for (let j = c; j < 2 * n; j++) A[i][j] -= q * A[c][j]; } } return A.map(r => r.slice(n)); }

/* what an aim goes to: a corner (on the floor or at the ceiling), the ceiling, the floor */
export const isCorner = a => a.k === 'c' || a.k === 't', isUp = a => a.k === 't' || a.k === 'e', isLow = a => a.k === 'c' || a.k === 's' || a.k === 'b';
/* the height of the ceiling out of the corners that were aimed at below and above, or null. Before anything is fitted */
export function roofOf(aims, g = {}) { const Z = []; for (const a of aims) if (a.k === 't') { const b = aims.find(q => q.k === 'c' && q.i === a.i), p = b && spot(b, g); if (!p) continue; const d = a.o ? dist(p, a.o) : hyp(...p) - (g.arm === undefined ? USUAL.arm[0] : g.arm), z = (a.o ? a.o[2] : g.H || USUAL.H[0]) + Math.max(5, d) * Math.tan(a.el - (a.o ? 0 : (g.tilt || 0) * RAD)); if (z > 180 && z < 600) Z.push(z); } Z.sort((a, b) => a - b); return Z.length ? Z[Z.length >> 1] : null; }

/* ---------- where one aim meets the floor, before anything is fitted ---------- */
/* g: { H, top, tilt (degrees), arm }; the same answer for both ways: [x, y] in cm, or null when the line does not come down within 15 m */
export function spot(a, g = {}) {
  const H = a.o ? a.o[2] : g.H || USUAL.H[0], el = a.el - (a.o ? 0 : (g.tilt || 0) * RAD), up = isUp(a) || a.k === 'top', z = up ? (g.top || USUAL.top[0]) - H : -H; if (up ? el < 0.03 : el > -0.03) return null;
  const d = z / Math.tan(el) + (a.o ? 0 : g.arm === undefined ? USUAL.arm[0] : g.arm); if (!(d > 0 && d < 1500)) return null; const u = way2(a.yaw - ((g.off && g.off[a.run]) || 0)); return a.o ? [a.o[0] + u[0] * d, a.o[1] + u[1] * d] : [u[0] * d, u[1] * d];
}
const cut = (a, b, c, d) => { const u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], k = u[0] * v[1] - u[1] * v[0]; if (!(Math.abs(k) > 1e-6 + 0.05 * hyp(...u) * hyp(...v))) return null; const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / k; return [a[0] + u[0] * t, a[1] + u[1] * t]; };
/* the corners as they stand after the taps so far; hidden ones from the spots on their two walls. null = not known yet */
export function rough(aims, n, g, closed) {
  const P = Array(n).fill(null), W = Array.from({ length: n }, () => []), E = []; for (const a of aims) { if (isCorner(a) && a.i < n && !a.again) { const q = spot(a, g); if (q && (!P[a.i] || a.k === 'c')) P[a.i] = q; } else if (a.k === 's' && a.i < n) { const q = spot(a, g); if (q) W[a.i].push(q); } else if (a.k === 'e' && a.i < n) E.push(a); else if (a.k === 'w' && a.i < n && !a.again) for (const m of [-60, 60]) W[a.i].push([a.p[0] - a.n[1] * m, a.p[1] + a.n[0] * m]); }
  /* a spot at the ceiling says where its wall is only as well as the height is known: it helps only where nothing lower was seen of that wall, and never when it was meant for the height alone */
  const low = W.map(w => w.length); for (const a of E) if (!low[a.i] && !a.tip) { const q = spot(a, g); if (q) W[a.i].push(q); }
  for (let turn = 0; turn < 3; turn++) for (let i = 0; i < n; i++) if (!P[i]) {
    const p = (i + n - 1) % n, q = (i + 1) % n, open = !closed && (i === 0 || i === n - 1), A = [...(i || closed ? [P[p], ...W[p]] : [])].filter(Boolean), B = [...(open && i ? [] : [P[q]]), ...W[i]].filter(Boolean); if (A.length > 1 && B.length > 1) P[i] = cut(A[0], A[A.length - 1], B[0], B[B.length - 1]);
    if (!P[i] && turn && A.length && B.length) { /* only one point on a wall: then the corner is taken for square, along the direction of the walls that are known */
      const a = A[A.length - 1], b = B[0], pp = P[(i + n - 2) % n], q2 = P[(i + 2) % n]; let u = null; if (A.length > 1) u = [a[0] - A[0][0], a[1] - A[0][1]]; else if (P[p] && pp && (closed || i > 1)) u = [-(P[p][1] - pp[1]), P[p][0] - pp[0]]; else if (B.length > 1) u = [-(B[B.length - 1][1] - b[1]), B[B.length - 1][0] - b[0]]; else if (P[q] && q2 && (closed || i < n - 2)) u = [q2[0] - P[q][0], q2[1] - P[q][1]]; else if (turn > 1) { P[i] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; continue; }
      if (u) { const l = hyp(...u) || 1, s = ((b[0] - a[0]) * u[0] + (b[1] - a[1]) * u[1]) / l; P[i] = [a[0] + u[0] / l * s, a[1] + u[1] / l * s]; }
    }
  }
  return P;
}

/* ---------- the fit ---------- */
/* o: { ar, door: cm, doorSd, body: cm, wall: { i, cm }, tilt: [degrees, ±] of this phone, planes: [{ p, n }], free: keep every angle, straight: [walls that the person says are not slanting] }
      high: how much higher than usual the phone is held (only bestFit uses it)
   → { P, H, top, x, len: [], err: [], own: [], herr, hown, square: [], g, ok } */
export function settle(aims, n, o = {}) {
  const use = aims.filter(a => 'ctsbdew'.includes(a.k) && (a.k === 'b' || a.k === 'd' || a.i === undefined || a.i < n)).map(a => ({ ...a })), ar = !!o.ar, runs = 1 + Math.max(0, ...use.map(a => a.run || 0));
  const body = (o.body ? eyesOf(o.body) : USUAL.H).map(v => v * (o.ar || !o.high ? 1 : o.high)), tilt = o.tilt || USUAL.tilt, t0 = use.length ? use[0].t : 0, long = Math.max(1, ...use.map(a => a.way || 0)), swim = Math.max(1, long * 0.007), 
    /* in the real room a ceiling that was seen needs no usual value, as long as something tells its height: a spot on the floor, a found wall or a typed one */
    low = use.some(a => isLow(a) || a.k === 'w'), roof = o.roof || [roofOf(use, ar ? {} : { H: body[0], tilt: tilt[0] }) || USUAL.top[0], 0], topSd = roof[1] || USUAL.top[1] * (ar && use.some(isUp) && (low || o.wall) ? 5 : 1), top0 = o.roof ? roof[0] : USUAL.top[0];
  /* the unknowns, in this order: corners, ceiling, then those of the way, then a turn (and a shift) for every later run, then the direction of the walls */
  const iT = 2 * n, iH = iT + 1, iB = iH + 1, iA = iB + 1, iG = iA + 1, iD = iG + 1, iR = iD + 1, each = ar ? 3 : 1, iF = iR + each * (runs - 1), size = iF + 1;
  /* ar: iH floor error, iB turned, iA iG shift, iD how much too long its metre is, per cent.  aim: iH height of the eyes, iB tilt, iA arm, iG gain, iD drift */
  const x0 = Array(size).fill(0); x0[iT] = roof[0]; if (!ar) { x0[iH] = body[0]; x0[iB] = tilt[0]; x0[iA] = USUAL.arm[0]; }
  /* later runs start at the turn that brings the corner that was aimed at again to where it was */
  const off = Array(runs).fill(0), move = Array.from({ length: runs }, () => [0, 0]), g0 = { H: x0[iH], tilt: x0[iB], top: roof[0], off };
  for (let r = 1; r < runs; r++) { const L = use.filter(a => a.run === r && a.again && isCorner(a)), first = a => use.find(b => isCorner(b) && b.i === a.i && !b.again && (b.run || 0) < r) || use.find(b => isCorner(b) && b.i === a.i && (b.run || 0) < r), g = { top: roof[0] }; if (!ar) { const a = L[0], b = a && first(a); if (b) off[r] = wrap(a.yaw - b.yaw + off[b.run || 0]); } else if (L.length > 1) { const p = L.slice(0, 2).map(a => spot(a, g)), q = L.slice(0, 2).map(a => { const b = first(a), s = b && spot(b, g); return s && b.run ? place(s, off[b.run], move[b.run]) : s; }); if (p.every(Boolean) && q.every(Boolean)) { off[r] = wrap(yawOf(p[1][0] - p[0][0], p[1][1] - p[0][1]) - yawOf(q[1][0] - q[0][0], q[1][1] - q[0][1])); const s = place(p[0], off[r], [0, 0]); move[r] = [q[0][0] - s[0], q[0][1] - s[1]]; } } }
  const list = ar ? use.map(a => a.run ? turnedAim(a, off[a.run], move[a.run]) : a) : use; for (let r = 1; r < runs; r++) if (!ar) x0[iR + r - 1] = off[r] / RAD;
  const P0 = rough(list, n, ar ? { top: roof[0] } : g0, true); if (P0.some(p => !p)) return { ok: false, missing: P0.findIndex(p => !p) }; P0.forEach((p, i) => { x0[2 * i] = p[0]; x0[2 * i + 1] = p[1]; });
  /* the wall the door of the scale stands in: the one between the two looks at it */
  const door = list.filter(a => a.k === 'b' || a.k === 'd'); if (door.length) { const yaw = door[0].yaw + wrap(door[door.length - 1].yaw - door[0].yaw) / 2 - off[door[0].run || 0] * (ar ? 0 : 1), u = way2(yaw); let best = null; P0.forEach((A, i) => { const B = P0[(i + 1) % n], v = [B[0] - A[0], B[1] - A[1]], k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 1e-6) return; const d = (A[0] * v[1] - A[1] * v[0]) / k, t = (A[0] * u[1] - A[1] * u[0]) / k; if (d > 0 && t > -0.02 && t < 1.02 && (!best || d < best.d)) best = { d, i }; }); for (const a of door) a.i = best ? best.i : 0; }
  const L0 = P0.map((p, i) => dist(p, P0[(i + 1) % n])), dir = i => yawOf(P0[(i + 1) % n][0] - P0[i][0], P0[(i + 1) % n][1] - P0[i][1]);

  /* the line of one aim with what is known of this phone now: where it starts, where it looks */
  const line = (a, x) => { if (ar) { const s = (a.way || 0) / long, r = a.run ? iR + 3 * (a.run - 1) : 0, o = r ? place(a.o, x[r] * RAD, [x[r + 1], x[r + 2]]) : a.o; const k = 1 + x[iD] / 100; return { o: [o[0] * k - x[iA] * s, o[1] * k - x[iG] * s], H: a.o[2] * k + x[iH], yaw: a.yaw - (x[iB] * s + (r ? x[r] : 0)) * RAD, el: a.el, arm: 0 }; }
    return { o: [0, 0], H: x[iH], yaw: a.yaw - x[iG] / 100 * a.turn - (x[iD] * (a.t - t0) / 60 + (a.run ? x[iR + a.run - 1] : 0)) * RAD, el: a.el - x[iB] * RAD, arm: x[iA] }; };
  const wallNow = (a, x) => { const s = (a.way || 0) / long, r = a.run ? iR + 3 * (a.run - 1) : 0, p = r ? place(a.p, x[r] * RAD, [x[r + 1], x[r + 2]]) : a.p; const k = 1 + x[iD] / 100; return { p: [p[0] * k - x[iA] * s, p[1] * k - x[iG] * s], n: place(a.n, (x[iB] * s + (r ? x[r] : 0)) * RAD, [0, 0]) }; };
  const hand = (ar ? HAND_AR : HAND) * RAD, sway = ar ? SWAY_AR : SWAY, bob = ar ? SWAY_AR : BOB, spread = (a, far) => { const s = a.sd || 0, up = !ar && a.el > 0.05 ? UP : 0; return { y: Math.sqrt(sq(hand) + sq(s) + sq(sway / far)), e: Math.sqrt(sq(hand) + sq(s) + (sq(bob) + sq(up / 2)) * sq(Math.cos(a.el) / far) + (sq(sway) + sq(up)) * sq(Math.sin(a.el) / far)) }; };
  const wallAt = (l, A, B) => { const u = way2(l.yaw), v = [B[0] - A[0], B[1] - A[1]], k = u[0] * v[1] - u[1] * v[0], w = [A[0] - l.o[0], A[1] - l.o[1]]; return Math.abs(k) < 1e-6 ? 1e4 : (w[0] * v[1] - w[1] * v[0]) / k; }; // how far away the line meets the wall, seen from above

  function run(kinds, x, rounds) {
    /* the spread of every aim from where things are now, kept for the whole fit */
    const S = list.map(a => { if (a.k === 'w') return null; const l = line(a, x); let far = 200; if (a.k === 'c' || a.k === 't') far = dist([x[2 * a.i], x[2 * a.i + 1]], l.o); else if (a.k === 's' || a.k === 'b') far = Math.min(1200, l.H / Math.tan(Math.max(0.06, -l.el))); else { const A = [x[2 * a.i], x[2 * a.i + 1]], j = (a.i + 1) % n; far = Math.min(1200, Math.abs(wallAt(l, A, [x[2 * j], x[2 * j + 1]]))); } far = Math.max(40, far); return { far, ...spread(a, far) }; });
    const f = x => {
      const r = []; list.forEach((a, k) => {
        if (a.k === 'w') { const w = wallNow(a, x), A = [x[2 * a.i], x[2 * a.i + 1]], j = (a.i + 1) % n, B = [x[2 * j], x[2 * j + 1]], L = dist(A, B) || 1, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L; r.push(((w.p[1] - A[1]) * ux - (w.p[0] - A[0]) * uy) / FACE, (ux * w.n[0] + uy * w.n[1]) / hyp(FACET * RAD, 1.5 / L)); return; }
        const l = line(a, x), s = S[k]; if (a.k === 'c' || a.k === 't') { const dx = x[2 * a.i] - l.o[0], dy = x[2 * a.i + 1] - l.o[1], d = Math.max(5, hyp(dx, dy) - l.arm); r.push(wrap(l.yaw - yawOf(dx, dy)) / s.y, (l.el - Math.atan2((a.k === 't' ? x[iT] : 0) - l.H, d)) / s.e); return; }
        if (a.k === 's' || a.k === 'b') { const e = Math.min(-0.03, l.el), d = l.arm - l.H / Math.tan(e), u = way2(l.yaw), q = [l.o[0] + u[0] * d, l.o[1] + u[1] * d], A = [x[2 * a.i], x[2 * a.i + 1]], j = (a.i + 1) % n, B = [x[2 * j], x[2 * j + 1]], L = dist(A, B) || 1, nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L, c = nx * u[0] + ny * u[1], w = Math.sqrt(sq(c * l.H / sq(Math.sin(e)) * s.e) + sq(1 - c * c > 0 ? Math.sqrt(1 - c * c) * d * s.y : 0) + (a.k === 'b' ? sq(RECESS) : 1)); r.push(((q[0] - A[0]) * nx + (q[1] - A[1]) * ny) / w); return; }
        const A = [x[2 * a.i], x[2 * a.i + 1]], j = (a.i + 1) % n, d = Math.max(5, Math.min(2000, wallAt(l, A, [x[2 * j], x[2 * j + 1]]) - l.arm)); if (a.k === 'e') { r.push((l.H + d * Math.tan(l.el) - x[iT]) / Math.sqrt(2 + sq(s.far / sq(Math.cos(a.el)) * s.e))); return; } r.push((l.H + d * Math.tan(l.el) - o.door) / Math.sqrt(sq(o.doorSd || 3) + sq(s.far / sq(Math.cos(a.el)) * s.e) + sq(Math.tan(a.el) * RECESS)));
      });
      r.push((x[iT] - top0) / topSd); if (ar) r.push(x[iH] / (o.floor || USUAL.floor[1]), x[iB] / (USUAL.turned[1] * Math.max(0.4, long / 1000)), x[iA] / swim, x[iG] / swim, x[iD] / USUAL.metre[1]); else r.push((x[iH] - body[0]) / body[1], (x[iB] - tilt[0]) / tilt[1], (x[iA] - USUAL.arm[0]) / USUAL.arm[1], x[iG] / USUAL.gain[1], x[iD] / USUAL.drift[1]);
      for (let i = iR; i < iF; i++) r.push(x[i] / (ar ? 400 : 2000)); r.push(x[iF] / 1000);
      kinds.forEach((m, i) => { if (m === null) return; const j = (i + 1) % n, u = way2((x[iF] + m * 90) * RAD); r.push(((x[2 * j] - x[2 * i]) * u[1] - (x[2 * j + 1] - x[2 * i + 1]) * u[0]) / SQUARE); });
      if (o.wall && o.wall.cm) { const i = o.wall.i, j = (i + 1) % n; r.push((hyp(x[2 * i] - x[2 * j], x[2 * i + 1] - x[2 * j + 1]) - o.wall.cm) / (o.wall.sd || 0.8)); }
      if (o.planes) o.planes.forEach((p, q) => { const i = near[q]; if (i === null) return; for (const j of [i, (i + 1) % n]) r.push(((x[2 * j] - p.p[0]) * p.n[0] + (x[2 * j + 1] - p.p[1]) * p.n[1]) / 3.2); }); return r;
    };
    return least(f, x, rounds);
  }
  /* walls that the phone itself has seen: used only where they lie on a wall of ours */
  const near = (o.planes || []).map(p => { let best = null, bd = 12; P0.forEach((a, i) => { const b = P0[(i + 1) % n], l = L0[i] || 1; if (l < 40 || Math.abs(((b[0] - a[0]) * p.n[0] + (b[1] - a[1]) * p.n[1]) / l) > 0.09) return; const d = Math.max(...[a, b].map(q => Math.abs((q[0] - p.p[0]) * p.n[0] + (q[1] - p.p[1]) * p.n[1]))); if (d < bd) { bd = d; best = i; } }); return best; });

  /* right angles: first every wall that could be square is taken for square; then those go free that the aims clearly speak against */
  let phi = 0, sx = 0, sy = 0; L0.forEach((l, i) => { sx += l * Math.cos(4 * dir(i)); sy += l * Math.sin(4 * dir(i)); }); phi = Math.atan2(sy, sx) / 4; x0[iF] = phi / RAD;
  const lean = i => { const d = dir(i) - phi, m = Math.round(d / (Math.PI / 2)); return [m, Math.abs(d - m * Math.PI / 2) / RAD]; }, wide = ar ? 9 : 17, none = Array(n).fill(null), must = new Set(o.straight || []); let kinds = o.free ? none : P0.map((_, i) => { const [m, d] = lean(i); return must.has(i) || d < wide + (L0[i] < 90 ? 14 : 0) ? m : null; });
  let best = run(kinds, x0); best = run(kinds, best.x); if (!o.free) {
    const free = run(none, best.x), PRICE = ar ? 14 : 10; let left = 3; while (left-- > 0 && best.E - free.E > PRICE && kinds.some(k => k !== null)) { let win = null; kinds.forEach((k, i) => { if (k === null || must.has(i)) return; const t = kinds.slice(); t[i] = null; const q = run(t, best.x, 12); if (!win || q.E < win.q.E) win = { t, q }; }); if (!win || best.E - win.q.E < PRICE) break; kinds = win.t; best = run(kinds, win.q.x); }
  }
  const x = best.x, P = P0.map((_, i) => [x[2 * i], x[2 * i + 1]]), C = inverse(best.N), len = P.map((p, i) => dist(p, P[(i + 1) % n]));
  if (!Number.isFinite(best.E) || x.some(v => !Number.isFinite(v)) || C.some(r => r.some(v => !Number.isFinite(v))) || len.some(l => l < 8 || l > 2500)) return { ok: false, missing: -1 };
  /* how the length of a wall follows the unknowns; then its spread, and that of the relation between two walls */
  const G = P.map((p, i) => { const j = (i + 1) % n, v = Array(size).fill(0), u = [(P[j][0] - p[0]) / (len[i] || 1), (P[j][1] - p[1]) / (len[i] || 1)]; v[2 * i] = -u[0]; v[2 * i + 1] = -u[1]; v[2 * j] = u[0]; v[2 * j + 1] = u[1]; return v; }), T = Array(size).fill(0); T[iT] = 1;
  const both = (a, b) => { let s = 0; for (let i = 0; i < size; i++) if (a[i]) for (let j = 0; j < size; j++) if (b[j]) s += a[i] * C[i][j] * b[j]; return s; }, rel = G.map((v, i) => v.map(q => q / (len[i] || 1))), rT = T.map(q => q / x[iT]);
  const shape = (v, skip) => { let s = 0, m = 0; rel.forEach((w, j) => { if (j === skip || len[j] < 60) return; const d = v.map((q, k) => q - w[k]); s += both(d, d); m++; }); return Math.sqrt(m ? s / m : both(v, v)); }, fit = best.E / Math.max(4, best.r.length - size + 6), more = Math.sqrt(Math.max(1, Math.min(4, fit)));
  const err = G.map((v, i) => SURE * more * Math.sqrt(both(v, v) + sq(CORNER))), own = rel.map((v, i) => SURE * more * hyp(len[i] * shape(v, i), CORNER * 1.3));
  const seenTop = list.some(isUp), herr = SURE * more * Math.sqrt(both(T, T)), hown = SURE * more * x[iT] * shape(rT, -1), g = { H: x[iH], tilt: ar ? 0 : x[iB], arm: ar ? 0 : x[iA], top: x[iT], off: Array.from({ length: runs }, (_, r) => r ? x[iR + each * (r - 1)] * RAD + (ar ? off[r] : 0) : 0) };
  return { ok: true, P, len, err, own, top: x[iT], seenTop, herr, hown, square: kinds, phi: x[iF] * RAD, E: best.E, fit, g, x, ray: a => { const q = ar && a.run ? turnedAim(a, off[a.run], move[a.run]) : a; return line(q, x); }, wallAt, close: gap(list, n, g) };
}
/* The fit that the app uses. The phone tells its turn in two ways: its own finished direction, which steel nearby can bend, and the plain turning speed added up by us (yawG, and yawH for phones
   that name the axes the other way round). The one that agrees best with the right angles and with the second look at the first corner is taken. When nothing fits together, every angle is left free. */
export function bestFit(aims, n, o = {}) {
  /* the wall that was typed is far from what was measured: then the metre of the phone is wrong (it has not moved enough, or it is held very low), not the shape of the room. So everything is made larger or smaller first */
  /* every corner was aimed at under the ceiling and nothing on the floor: then the typed wall tells how high the ceiling is, not how long the metre of the phone is */
  if (o.wall && o.wall.cm && !o.high && !o.roof && aims.some(isUp) && !aims.some(a => isLow(a) || a.k === 'w')) { const f = bestFit(aims, n, { ...o, wall: null }); if (f.ok) { const eye = o.ar ? aims.reduce((s, a) => s + a.o[2], 0) / aims.length : f.g.H; return bestFit(aims, n, { ...o, high: 1, roof: [eye + (f.top - eye) * o.wall.cm / f.len[o.wall.i], 5 * USUAL.top[1]] }); } }
  if (o.wall && o.wall.cm && !o.high) { const f = bestFit(aims, n, { ...o, wall: null }), k = f.ok ? o.wall.cm / f.len[o.wall.i] : 1; if (Math.abs(k - 1) > (o.ar ? 0.035 : 0.12)) { if (!o.ar) return bestFit(aims.filter(a => a.k !== 'b' && a.k !== 'd'), n, { ...o, high: k * f.g.H / (o.body ? eyesOf(o.body) : USUAL.H)[0] }); /* the tape is believed, not the usual height of a door */ const m = v => v.map(c => c * k), up = a => ({ ...a, way: (a.way || 0) * k, ...(a.o ? { o: m(a.o) } : {}), ...(a.p ? { p: m(a.p) } : {}) }), g = bestFit(aims.map(up), n, { ...o, high: 1, planes: (o.planes || []).map(up) }); if (g.ok) { const ray = g.ray; g.ray = a => ray(up(a)); } return g; } }
  let best = settle(aims, n, o); if (!o.ar) for (const k of ['yawG', 'yawH', 'yawC']) if (aims.every(a => Number.isFinite(a[k]))) { const g = settle(aims.map(a => ({ ...a, yaw: a[k] })), n, o); if (g.ok && (!best.ok || g.E < best.E)) { best = g; best.by = k; const ray = g.ray; best.ray = a => ray(Number.isFinite(a[k]) ? { ...a, yaw: a[k] } : a); } }
  if (!best.ok && !o.free) { const g = settle(aims, n, { ...o, free: 1 }); if (g.ok) best = g; } return best;
}
const place = (p, yaw, m) => { const c = Math.cos(-yaw), s = Math.sin(-yaw); return [p[0] * c - p[1] * s + m[0], p[0] * s + p[1] * c + m[1]]; };
const turnedAim = (a, yaw, m) => { if (a.k === 'w') return { ...a, p: place(a.p, yaw, m), n: place(a.n, yaw, [0, 0]) }; const q = place(a.o, yaw, m); return { ...a, yaw: a.yaw - yaw, o: [q[0], q[1], a.o[2]] }; };
/* how far apart the first look at a corner and the last look at it are: cm in the real room, degrees when turning */
function gap(L, n, g) { const a = L.find(q => isCorner(q) && q.i === 0 && !q.again), b = L.filter(q => isCorner(q) && q.i === 0 && q.again && (q.run || 0) === (a && a.run || 0)).pop(); if (!a || !b) return null; if (a.o) { const p = spot(a, g), q = spot(b, g); return p && q ? dist(p, q) : null; } return Math.abs(wrap(b.yaw - a.yaw)) / RAD; }

/* ---------- doors and windows: two aims, lower left and upper right corner ---------- */
/* where an aim meets a wall: { wall, p: [x, y], z }. wall = the one that must be meant, or undefined */
export function onWalls(fit, a, wall) {
  const l = fit.ray(a), u = way2(l.yaw), n = fit.P.length; let best = null; for (let i = 0; i < n; i++) { if (wall !== undefined && i !== wall) continue; const A = fit.P[i], B = fit.P[(i + 1) % n], d = fit.wallAt(l, A, B); if (!(d > 5) || d > 2500) continue; const p = [l.o[0] + u[0] * d, l.o[1] + u[1] * d], L = dist(A, B) || 1, s = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1])) / L; if (wall === undefined && (s < -12 || s > L + 12)) continue; if (!best || d < best.d) best = { wall: i, p, d, s, L, z: l.H + (d - l.arm) * Math.tan(l.el) }; }
  return best;
}

/* ---------- the common hand-over ---------- */
const round = v => Math.round(v);
/* pairs: [{ kind, a, b, h }] the two aims of every opening; h = known height. o.scale, o.how, o.known: { i, cm } the wall that was measured with a tape */
export function toDraft(fit, pairs = [], o = {}) {
  if (o.known) { const k = o.known.cm / fit.len[o.known.i], m = p => [p[0] * k, p[1] * k]; if (Math.abs(k - 1) < 0.03) { const old = fit; fit = { ...old, P: old.P.map(m), len: old.len.map(v => v * k), ray: a => { const l = old.ray(a); return { ...l, o: m(l.o), H: l.H * k, arm: l.arm * k }; }, top: old.top * k }; } }
  /* the first wall lies at the top and runs to the right; corners clockwise */
  const n = fit.P.length, k0 = fit.square[0], yaw0 = k0 === null || k0 === undefined ? yawOf(fit.P[1][0] - fit.P[0][0], fit.P[1][1] - fit.P[0][1]) : fit.phi + k0 * Math.PI / 2, area = fit.P.reduce((s, p, i) => { const q = fit.P[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), back = area < 0; let base = yaw0 + (back ? Math.PI : 0);
  if (k0 === null && fit.square.some(k => k !== null)) base = fit.phi + Math.round((base - fit.phi) / (Math.PI / 2)) * Math.PI / 2; /* a slanting first wall: the others keep level */
  const turnBy = Math.PI / 2 - base, c = Math.cos(turnBy), s = Math.sin(turnBy), spin = p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c], order = Array.from({ length: n }, (_, i) => back ? (n - i) % n : i), wallOf = i => back ? (n - i - 1) % n : i; let Q = order.map(i => spin(fit.P[i])); let mx = Math.min(...Q.map(p => p[0])), my = Math.min(...Q.map(p => p[1])); if (o.known) { const q = Q[order.findIndex((_, i) => wallOf(i) === o.known.i)]; mx += q[0] - mx - round(q[0] - mx); my += q[1] - my - round(q[1] - my); } // whole centimetres count from an end of that wall
  Q = Q.map(p => [p[0] - mx, p[1] - my]); order.forEach((_, i) => { const k = fit.square[wallOf(i)]; if (k === null || k === undefined) return; const j = (i + 1) % n, ax = Math.abs(Q[i][0] - Q[j][0]) < Math.abs(Q[i][1] - Q[j][1]) ? 0 : 1, m = (Q[i][ax] + Q[j][ax]) / 2; Q[i][ax] = Q[j][ax] = m; }); const poly = Q.map(p => p.map(v => Math.max(0, round(v)))), h = Math.min(600, Math.max(180, round(fit.top)));
  const openings = []; pairs.forEach((q, m) => { const A = onWalls(fit, q.a), w = A && A.wall, B = A && onWalls(fit, q.b, w); if (!A || !B) return; const i = back ? n - 1 - w : w, a = poly[i], b = poly[(i + 1) % n], L = dist(a, b); if (L < 25) return; const at = [A, B].map(z => { const p = spin(z.p); return ((p[0] - mx - a[0]) * (b[0] - a[0]) + (p[1] - my - a[1]) * (b[1] - a[1])) / L; }), lo = Math.max(0, Math.min(...at)), hi = Math.min(L, Math.max(...at)), wide = Math.max(20, round(hi - lo)); if (wide > L) return;
    const from = Math.min(...at), over = openings.find(z => z.wall === i && Math.min(z.at + z.w, from + wide) - Math.max(z.at, from) > 0.5 * Math.min(z.w, wide)); if (over) return; /* the same door aimed at twice */
    const door = q.kind !== 'window', low = Math.min(A.z, B.z), high = Math.max(A.z, B.z), sill = door ? 0 : Math.max(0, Math.min(h - 40, round(low))), tall = Math.max(30, Math.min(h - sill, round(q.h || (door ? high : high - low)))); openings.push({ id: 'a' + (m + 1), kind: q.kind, wall: i, at: Math.min(round(L) - wide, round(lo)) < 0 ? 0 : Math.min(round(L) - wide, round(lo)), w: wide, h: tall, sill, hinge: 'a', swing: q.kind === 'window' || q.kind === 'opening' ? 'out' : 'in' }); });
  const up = v => Math.max(1, Math.ceil(v)); return { how: o.how || 'aim', poly, h, openings, items: [], sides: poly.map((p, i) => { const w = wallOf(i), yes = o.known && o.known.i === w; return { cm: yes ? o.known.cm : round(dist(p, poly[(i + 1) % n])), err: yes ? 0 : up(fit.err[w]), own: yes ? 0 : up(fit.own[w]), seen: true }; }), ...(o.known ? { known: { walls: poly.map((_, i) => i).filter(i => wallOf(i) === o.known.i), h: false, all: true } } : {}), herr: up(fit.herr), hown: up(fit.hown), scale: o.scale || 'none', cam: null, photo: null };
}

/* ---------- the sensors: from the three angles of the phone to a direction ---------- */
/* alpha, beta, gamma in degrees as the browser gives them → which way the back camera looks and which way is up for it: { yaw, el, roll } */
export function lookOf(al, be, ga) { const a = al * RAD, b = be * RAD, c = ga * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(c), sg = Math.sin(c); return { d: [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -cb * cg], up: [-sa * cb, ca * cb, sb], right: [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg] }; } // east, north, up
export const yawEl = d => [Math.atan2(d[0], d[1]), Math.asin(Math.max(-1, Math.min(1, d[2] / (hyp(...d) || 1))))];
/* the middle of several looks, and how much they shake (degrees); trims isolated tap-jolt outliers when enough samples exist */
export function steady(L) {
  const meanDir = A => { const m = [0, 1, 2].map(i => A.reduce((s, d) => s + d[i], 0) / A.length), l = hyp(...m) || 1; return m.map(v => v / l); };
  let A = L;
  if (L.length >= 6) {
    const q0 = meanDir(L), cut = Math.max(1, Math.floor(L.length * 0.15));
    const scored = L.map(d => [d, sq(d[0] - q0[0]) + sq(d[1] - q0[1]) + sq(d[2] - q0[2])]).sort((a, b) => a[1] - b[1]);
    A = scored.slice(0, L.length - cut).map(x => x[0]);
  }
  const q = meanDir(A);
  return { d: q, shake: Math.sqrt(A.reduce((s, d) => s + sq(d[0] - q[0]) + sq(d[1] - q[1]) + sq(d[2] - q[2]), 0) / A.length) / RAD };
}

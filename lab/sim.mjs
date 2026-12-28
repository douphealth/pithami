// made-up rooms with known sizes, seen by a person who turns round holding the phone before them; sensors with real faults
//   node sim.mjs [rooms] [mode: hand|track] [seed]
import { turn } from '../app/site/js/scan-geo.js'; import { room } from '../app/site/js/scan-room.js'; import { inside, area } from '../app/site/js/geom.js';
const RAD = Math.PI / 180, NR = +process.argv[2] || 12, MODE = process.argv[3] || 'hand'; let sd = +process.argv[4] || 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd()), U = (a, b) => a + (b - a) * rnd();
function make() { // walls clockwise on the paper with y ahead: here world x right, y ahead
  const w = U(260, 560), d = U(260, 620), kind = rnd(); let P = [[0, 0], [w, 0], [w, d], [0, d]]; if (kind > 0.6) { const a = U(80, w * 0.45), b = U(80, d * 0.45); P = [[0, 0], [w, 0], [w, d - b], [w - a, d - b], [w - a, d], [0, d]]; } else if (kind > 0.45) { const a = U(60, w - 160), b = a + U(70, 130), c = U(25, 45); P = [[0, 0], [w, 0], [w, d], [b, d], [b, d - c], [a, d - c], [a, d], [0, d]]; }
  const H = U(245, 300), X = [], add = (x0, x1, y0, y1, z0, z1, lab) => { if ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every(([x, y]) => inside(P, Math.min(Math.max(x, x0 + 1), x1 - 1), Math.min(Math.max(y, y0 + 1), y1 - 1))) && !X.some(q => q.x0 < x1 && q.x1 > x0 && q.y0 < y1 && q.y1 > y0)) X.push({ x0, x1, y0, y1, z0, z1, lab }); };
  const bw = U(140, 180); add(0, 205, 60, 60 + bw, 0, 55, 7); add(w - 62, w, 0, U(100, 220), 0, U(205, 235), 35); add(w * 0.3, w * 0.3 + U(80, 180), 0, 45, 0, 75, 10); add(w * 0.45, w * 0.45 + 90, d * 0.52, d * 0.52 + 60, 0, 42, 64);
  const doors = [{ y: P[P.length - 1][1] > 0 ? U(d - 130, d - 95) : 0, w: 86 }]; const cam = [w * U(0.4, 0.6), Math.min(d * U(0.35, 0.5), d - 150)]; return { P, H, X, doors, cam, w, d };
}
function shoot(R0, o) {
  const F = [], N = 11, eye = o.eye, body = R0.cam, S = 200, drift = o.drift, dir = rnd() < 0.5 ? 1 : -1, y0 = U(0, 360); let wob = [0, 0];
  for (let row = 0; row < 2; row++) for (let k = 0; k < N; k++) {
    const turned = (row * N + k) * 360 / N, yaw = (y0 + dir * (turned + 3 * g())) * RAD, pitch = ((row ? -25 : 19) + 2.5 * g()) * RAD, roll = 1.5 * g() * RAD, R = turn(yaw, pitch, roll); wob = [wob[0] * 0.8 + g() * 1.5, wob[1] * 0.8 + g() * 1.5];
    const p = [body[0] + wob[0] + o.arm * Math.sin(yaw), body[1] + wob[1] + o.arm * Math.cos(yaw), eye + 1.5 * g()], fy = 0.755, fx = 1.007, lab = new Uint8Array(S * S), dw = 98, dh = 130, dep = new Float32Array(dw * dh), kf = (o.kr ??= Math.exp(0.1 * g())) * Math.exp(0.05 * g());
    const cast = (u, v) => { const a = (u - 0.5) / fx, b = (0.5 - v) / fy, D = [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]]; let t = D[2] < 0 ? -p[2] / D[2] : (R0.H - p[2]) / D[2], l = D[2] < 0 ? 3 : 5; const P = R0.P, n = P.length;
      for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = D[0] * ey - D[1] * ex; if (Math.abs(det) < 1e-9) continue; const q = ((A[0] - p[0]) * ey - (A[1] - p[1]) * ex) / det, s = ((A[0] - p[0]) * D[1] - (A[1] - p[1]) * D[0]) / det; if (q > 0 && q < t && s >= 0 && s <= 1) { t = q; l = 0; if (i === n - 1) { const y = p[1] + D[1] * q, z = p[2] + D[2] * q; for (const h of R0.doors) if (y > h.y && y < h.y + h.w && z < 205) l = 14; } } }
      for (const b of R0.X) { let a0 = 0, a1 = 1e9; for (const [q, e, lo, hi] of [[p[0], D[0], b.x0, b.x1], [p[1], D[1], b.y0, b.y1], [p[2], D[2], b.z0, b.z1]]) { const i = 1 / (e || 1e-9), m = (lo - q) * i, M = (hi - q) * i; a0 = Math.max(a0, Math.min(m, M)); a1 = Math.min(a1, Math.max(m, M)); } if (a0 < a1 && a0 > 1 && a0 < t) { t = a0; l = b.lab; } } return [t, l]; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) lab[y * S + x] = cast((x + 0.5) / S, (y + 0.5) / S)[1]; for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) dep[y * dw + x] = cast((x + 0.5) / dw, (y + 0.5) / dh)[0] / 100 * kf;
    // net faults: the edge a little off, in patches
    const sh = Array.from({ length: 12 }, () => Math.round(g() * 0.9)), L = new Uint8Array(S * S); for (let x = 0; x < S; x++) { const s = sh[x * 12 / S | 0]; for (let y = 0; y < S; y++) L[y * S + x] = lab[Math.min(S - 1, Math.max(0, y + s)) * S + x]; }
    // what the phone believes
    const tl = o.tilt * RAD, Rm = turn(yaw + (drift * turned / 360 * dir + o.yn * g()) * RAD, pitch + tl + o.pn * g() * RAD, roll + o.pn * g() * RAD);
    F.push({ R: Rm, fx: fx * o.ferr, fy: fy * o.ferr, p: MODE === 'track' ? [p[0] - body[0] + 0.6 * g(), p[1] - body[1] + 0.6 * g(), p[2] + 0.8 * g()] : [0, 0, 150], turned: turned * RAD, lab: L, W: S, H: S, dep, dw, dh }); }
  return F;
}
const E = [], Er = [], bad = [], t00 = Date.now(); let scaleErr = [], A = [];
for (let i = 0; i < NR; i++) {
  const R0 = make(), o = { eye: U(138, 162), arm: MODE === 'track' ? U(15, 45) : U(20, 50), drift: MODE === 'track' ? 0.5 * g() : 5 * g(), tilt: (MODE === 'track' ? 0.2 : 0.8) * g(), yn: MODE === 'track' ? 0.3 : 0.8, pn: 0.35, ferr: 1 + 0.012 * g() }, F = shoot(R0, o), t0 = performance.now(), r = room(F, MODE === 'track' ? { metric: true } : {}); const ms = performance.now() - t0 | 0;
  if (!r.ok) { bad.push(i); console.log(i, 'none', r.why); continue; } const T = R0.P.map((p, k) => { const q = R0.P[(k + 1) % R0.P.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), D = r.draft.sides.map(s => s.cm);
  // match lengths: same number of walls â†’ best turn; the plan is mirrored to paper so the order may run the other way
  let best = null; if (T.length === D.length) for (const Z of [D, D.slice().reverse()]) for (let s = 0; s < Z.length; s++) { const e = T.map((t, k) => Z[(k + s) % Z.length] - t), c = e.reduce((a, v) => a + Math.abs(v), 0); if (!best || c < best.c) best = { c, e, Z: T.map((_, k) => Z[(k + s) % Z.length]) }; }
  const ar = area(r.draft.poly) / area(R0.P); A.push(ar); if (!best) { bad.push(i); console.log(i, `walls ${T.length} â†’ ${D.length}`, 'true', T.map(Math.round).join(' '), '| got', D.map(Math.round).join(' '), 'area Ã—' + ar.toFixed(3), ms + 'ms'); continue; }
  const k = T.reduce((s, t) => s + t, 0) / best.Z.reduce((s, t) => s + t, 0); scaleErr.push((1 / k - 1) * 100); T.forEach((t, j) => { if (t > 60) { E.push(Math.abs(best.e[j]) / t * 100); Er.push(Math.abs(best.Z[j] * k - t) / t * 100); } });
  console.log(i, `${T.length} walls, true`, T.map(Math.round).join(' '), '| got', best.Z.map(Math.round).join(' '), '| h', Math.round(R0.H), Math.round(r.draft.h), '| scale off', ((1 / k - 1) * 100).toFixed(1) + '%', 'tilt', o.tilt.toFixed(2), (r.out.M.tilt / RAD).toFixed(2), 'arm', o.arm.toFixed(0), r.out.M.arm.toFixed(0), '|', r.draft.openings.length, 'open,', r.draft.items.map(q => q.kind).join(' '), ms + 'ms');
}
const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, p * a.length | 0)].toFixed(1) : '-'; };
console.log(`\n${NR} rooms, ${MODE}. other number of walls: ${bad.length}. wall error %: middle ${q(E, 0.5)}, 90% ${q(E, 0.9)} | after one wall is typed: middle ${q(Er, 0.5)}, 90% ${q(Er, 0.9)} | scale off: middle ${q(scaleErr.map(Math.abs), 0.5)} | area Ã—: ${q(A, 0.1)}â€¦${q(A, 0.5)}â€¦${q(A, 0.9)} | ${(Date.now() - t00) / 1000 | 0} s`);


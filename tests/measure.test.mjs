/* Measuring against rooms whose true size is known. Run: node measure.test.mjs */
import * as M from '../site/js/measure.js';
import { rng } from '../site/js/solve.js';
let fail = 0, n = 0; const ok = (t, v, x = '') => { n++; if (!v) fail++; console.log((v ? 'ok   ' : 'FAIL ') + t + (x !== '' ? '  ' + x : '')); };
const rnd = rng(5), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.28318 * rnd()), pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)];

/* synthetic photo: camera at C looking at T, wall in the plane z = 0 */
function camera(C, T, f, W, H, roll = 0) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = nrm(sub(T, C)); let x = nrm(cr(z, [0, 1, 0])), y = cr(x, z); const c = Math.cos(roll), s = Math.sin(roll); [x, y] = [x.map((v, i) => v * c + y[i] * s), y.map((v, i) => v * c - x[i] * s)]; return (X, Y) => { const d = sub([X, Y, 0], C), k = dot(d, z); return [W / 2 + f * dot(d, x) / k, H / 2 - f * dot(d, y) / k]; };
}
function trial(noise, withF, size, close) {
  const W = 250 + rnd() * 300, H = 240 + rnd() * 60, img = [4000, 3000], f35 = 24 + rnd() * 4, f = f35 * 5000 / 43.27, D = Math.max(W * f / 3700, H * f / 2700) * (close ? 1.02 : 1.12 + rnd() * 0.3), cam = camera([W / 2 + (rnd() - 0.5) * W * 0.5, 120 + rnd() * 40, D], [W / 2 + (rnd() - 0.5) * 20, H / 2 + (rnd() - 0.5) * 20, 0], f, ...img, (rnd() - 0.5) * 0.06), j = p => [p[0] + gauss() * noise, p[1] + gauss() * noise];
  const wall = [[0, 0], [W, 0], [W, H], [0, H]].map(p => j(cam(...p))), rx = W * (0.35 + rnd() * 0.3), ry = 120 + rnd() * 40, a = (rnd() - 0.5) * 0.05, ref = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const X = u * size[0] / 2, Y = v * size[1] / 2; return j(cam(rx + X * Math.cos(a) - Y * Math.sin(a), ry + X * Math.sin(a) + Y * Math.cos(a))); });
  const s = M.solveWall(wall, ref, { size, img, f: withF ? f * (1 + gauss() * 0.01) : 0, sigma: Math.max(noise, 1) }); if (!s) return null; const o = M.boxOnWall(s, cam(W * 0.2, 0), cam(W * 0.2 + 80, 210)); return { dw: Math.abs(s.w - W), dh: Math.abs(s.h - H), ew: s.ew, eh: s.eh, W, H, o: Math.abs(o.w - 80), oh: Math.abs(o.h - 210) };
}
for (const [t, noise, withF, size, lim] of [['A4, perfect marks', 0, false, M.REFS.a4p, 0.3], ['A4, marks 2 px off, no focal', 2, false, M.REFS.a4p, 7], ['A4, marks 3 px off, focal known', 3, true, M.REFS.a4p, 10], ['A4 landscape, 3 px, no focal', 3, false, M.REFS.a4l, 10], ['card, 3 px (small sheet, wide margin)', 3, true, M.REFS.card, 40]]) {
  const R = []; for (let i = 0; i < 160; i++) { const r = trial(noise, withF, size); if (r) R.push(r); } const dw = R.map(r => r.dw), inW = R.filter(r => r.dw <= r.ew).length / R.length, inH = R.filter(r => r.dh <= r.eh).length / R.length, med = pct(dw, 0.5), p90 = pct(dw, 0.9);
  ok(t, R.length === 160 && p90 < lim && inW > 0.88 && inH > 0.88, `width error median ${med.toFixed(1)} cm, 90% under ${p90.toFixed(1)} cm, stated margin holds ${(inW * 100).toFixed(0)}% / ${(inH * 100).toFixed(0)}%, typical margin ±${pct(R.map(r => r.ew), 0.5).toFixed(1)} cm, door ${pct(R.map(r => r.o), 0.9).toFixed(1)} cm`);
}
{ const cam = camera([150, 140, 420], [200, 130, 0], 2900, 4000, 3000), w = [[0, 0], [380, 0], [380, 270], [0, 270]].map(p => cam(...p)), s = M.solveWall(w, null, { h: 270, img: [4000, 3000], f: 2900 }); ok('known height instead of a sheet', Math.abs(s.w - 380) < 1.5, s.w.toFixed(1)); }

/* turning on the spot */
{ const cam = 145, room = [[-210, -160], [250, -160], [250, 190], [-210, 190]], ang = (x, y, z) => { const L = Math.hypot(x, y); return { yaw: Math.atan2(x, y), pitch: Math.atan2(z, L) }; };
  // device held upright: alpha = -yaw, beta = 90 + pitch, gamma = 0
  const v = (x, y, z, no = 0) => { const a = ang(x, y, z); return M.lookDir(-(a.yaw * 180 / Math.PI) + gauss() * no, 90 + a.pitch * 180 / Math.PI + gauss() * no, 0); };
  const P = room.map(([x, y]) => M.sight(v(x, -y, -cam), cam)); ok('turn: exact angles give the exact room', P.every((p, i) => Math.hypot(p.x - room[i][0], p.y - room[i][1]) < 0.01)); ok('turn: hidden corner through the ceiling', (() => { const p = M.sight(v(250, 160, 270 - cam), cam, 'ceiling', 270); return Math.hypot(p.x - 250, p.y + 160) < 0.01; })()); ok('turn: ceiling height', Math.abs(M.heightAt(v(250, 160, 270 - cam), cam, Math.hypot(250, 160)) - 270) < 0.01);
  const d = v(0, 100, 0); ok('phone upright looks to the horizon, north', Math.abs(d[1] - 1) < 1e-6 && Math.abs(d[2]) < 1e-6);
  let inside = 0, E = []; for (let i = 0; i < 400; i++) { const a = M.sight(v(...[room[0][0], -room[0][1]], -cam, 0.4), cam), b = M.sight(v(room[1][0], -room[1][1], -cam, 0.4), cam), e = Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 460); E.push(e); if (e < 2 * Math.hypot(a.e, b.e)) inside++; } ok('turn: 0.4 degree shake stays inside the stated margin', inside > 370, `460 cm wall, 90% under ${pct(E, 0.9).toFixed(0)} cm`); }

/* augmented reality rays */
{ const o = [0.4, 1.5, 0.2], to = (x, y, z) => { const d = [x - o[0], y - o[1], z - o[2]], l = Math.hypot(...d); return d.map(v => v / l); }; const f = M.rayFloor(o, to(2, 0, -1), 0); ok('ar: floor spot', Math.hypot(f[0] - 2, f[2] + 1) < 1e-6); const p = M.rayPost(o, to(2, 2.7, -1), [2, 0, -1]); ok('ar: height over a corner', Math.abs(p.y - 2.7) < 1e-6 && p.miss < 1e-6); const w = M.rayWall(o, to(1, 2.1, -2), [-1, 0, -2], [3, 0, -2]); ok('ar: spot on a wall', Math.abs(w.at - 2) < 1e-6 && Math.abs(w.y - 2.1) < 1e-6 && Math.abs(w.len - 4) < 1e-9); }

/* marks to plan */
{ const t = 0.3, c = Math.cos(t), s = Math.sin(t), P = [[0, 0], [400, 6], [397, 305], [-4, 298]].map(([x, y]) => [x * c - y * s, x * s + y * c]), q = M.squareUp(P), W = M.tidy(q.poly); ok('almost square room becomes square', q.square && Math.abs(W[1][1] - W[0][1]) < 1e-6 && Math.abs(W[1][0] - 398) < 6, 'moved ' + q.moved.toFixed(1)); }
{ const q = M.squareUp([[0, 0], [300, 0], [420, 120], [420, 300], [0, 300]]); ok('slanted wall is kept', !q.square && Math.abs(Math.hypot(q.poly[1][0] - q.poly[2][0], q.poly[1][1] - q.poly[2][1]) - 170) < 4); }
{ const j = M.joinWalls([{ len: 402, err: 4 }, { len: 300, err: 2 }, { len: 398, err: 4 }, { len: 302, err: 2 }]); ok('four walls close to a room', Math.abs(j.len[0] - 400) < 0.01 && Math.abs(j.len[1] - 301) < 0.01 && Math.abs(j.miss - Math.hypot(4, 2)) < 0.01); const l = M.joinWalls([{ len: 300, turn: 1 }, { len: 150, turn: -1 }, { len: 200, turn: 1 }, { len: 250, turn: 1 }, { len: 500, turn: 1 }, { len: 400, turn: 1 }]); ok('L shaped room closes', l && l.poly.length === 6 && l.miss < 0.01); }
{ const b = new Uint8Array(64), d = new DataView(b.buffer); d.setUint16(0, 0xFFD8); d.setUint16(2, 0xFFE1); d.setUint16(4, 58); d.setUint32(6, 0x45786966); const t = 12; d.setUint16(t, 0x4949); d.setUint16(t + 2, 42, true); d.setUint32(t + 4, 8, true); d.setUint16(t + 8, 1, true); d.setUint16(t + 10, 0x8769, true); d.setUint16(t + 12, 4, true); d.setUint32(t + 14, 1, true); d.setUint32(t + 18, 26, true); d.setUint16(t + 26, 1, true); d.setUint16(t + 28, 0xA405, true); d.setUint16(t + 30, 3, true); d.setUint32(t + 32, 1, true); d.setUint16(t + 36, 26, true); ok('focal length read from a photo file', M.focal35(b.buffer) === 26 && M.focal35(new ArrayBuffer(20)) === 0); }
console.log(`${n - fail}/${n} passed`); process.exitCode = fail ? 1 : 0;

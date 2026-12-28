/* Made-up rooms, a made-up person and a made-up phone with the faults that real ones have. Shared by aim-sim.mjs and aim-maths.mjs.
   Nothing here uses the app's own maths, so that it can check it. cm, degrees at the outside, radians inside. */
export const RAD = Math.PI / 180;
export function dice(seed) { let a = seed >>> 0; const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const n = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()); return { u, n, in: (a, b) => a + (b - a) * u(), pick: L => L[Math.floor(u() * L.length)] }; }
export const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), away = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
const cross = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < -1e-9 && s(c, d, a) * s(c, d, b) < -1e-9; };
export const sees = (P, p, q) => { const m = [p[0] + (q[0] - p[0]) * 0.999, p[1] + (q[1] - p[1]) * 0.999]; return inside(P, ...m) && inside(P, (p[0] + m[0]) / 2, (p[1] + m[1]) / 2) && !P.some((a, i) => cross(p, m, a, P[(i + 1) % P.length])); };

/* a room: { P (clockwise seen from above, y down), h, kind } */
export function room(r, kind) {
  const len = () => Math.exp(r.in(Math.log(220), Math.log(720))); let W = len(), H = len(); if (W * H > 48e4) { W *= 0.7; H *= 0.8; } kind = kind || r.pick(['box', 'box', 'box', 'box', 'box', 'L', 'L', 'cut', 'notch', 'slant']); let P;
  if (kind === 'L') { W = Math.max(W, 330); H = Math.max(H, 330); const a = r.in(90, W * 0.55), b = r.in(90, H * 0.55); P = [[0, 0], [W - a, 0], [W - a, b], [W, b], [W, H], [0, H]]; }
  else if (kind === 'cut') { const a = r.in(50, Math.min(W, H) * 0.45), b = r.u() < 0.6 ? a : r.in(50, Math.min(W, H) * 0.45); P = [[0, 0], [W - a, 0], [W, b], [W, H], [0, H]]; }
  else if (kind === 'notch') { W = Math.max(W, 380); H = Math.max(H, 280); const a = r.in(50, 130), b = r.in(25, 60), x = r.in(80, W - 80 - a); P = [[0, 0], [W, 0], [W, H], [x + a, H], [x + a, H - b], [x, H - b], [x, H], [0, H]]; }
  else if (kind === 'slant') { const s = r.in(0.1, 0.3) * W * (r.u() < 0.5 ? 1 : -1); P = [[0, 0], [W, 0], [W + s, H], [0, H]]; if (s < -W * 0.5) P[2][0] = W * 0.6; }
  else P = [[0, 0], [W, 0], [W, H], [0, H]];
  P = P.map(p => [p[0] + r.n(0, 0.9), p[1] + r.n(0, 0.9)]); /* no room is quite square */
  const t = r.in(0, 2 * Math.PI), c = Math.cos(t), s = Math.sin(t); return { kind, P: P.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]), h: r.in(242, 320) };
}
/* where the person stands: as many corners in sight as can be (a pillar always hides one), and of three such places the one nearest the middle, as the app asks for */
export function stand(r, P) { const b = [0, 1].map(k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))]), L = []; for (let i = 0; i < 60; i++) { const p = [r.in(...b[0]), r.in(...b[1])]; if (!inside(P, ...p) || P.some((q, j) => away(p, q, P[(j + 1) % P.length]) < 45)) continue; L.push({ p, n: P.filter(q => sees(P, p, q)).length }); } if (!L.length) return null; const n = Math.max(...L.map(q => q.n)); return L.filter(q => q.n === n).slice(0, 3).map(q => q.p).sort((a, q) => Math.max(...P.map(c => D(a, c))) - Math.max(...P.map(c => D(q, c))))[0]; }
/* a spot at the foot of a wall that can be seen from there, a third of the way from corner a towards corner b, or null */
export function foot(r, P, at, a, b) { for (const w of [r.in(0.25, 0.5), 0.15, 0.6, 0.8, 0.92]) { const q = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; if (sees(P, at, [q[0] + (at[0] - q[0]) * 0.01, q[1] + (at[1] - q[1]) * 0.01])) return q; } return null; }
/* a door that can be seen, at least 90 wide between the corners */
export function door(r, P, at) { const W = P.map((a, i) => i).filter(i => D(P[i], P[(i + 1) % P.length]) > 125); for (let k = 0; k < 40 && W.length; k++) { const i = r.pick(W), a = P[i], b = P[(i + 1) % P.length], L = D(a, b), w = r.in(72, 92), s = r.in(6, L - w - 6), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = t => [a[0] + u[0] * t, a[1] + u[1] * t]; if (sees(P, at, mix(p(s), at)) && sees(P, at, mix(p(s + w), at))) return { wall: i, s, w, h: r.n(205, 3), a: p(s), b: p(s + w) }; } return null; }
const mix = (p, q) => [p[0] + (q[0] - p[0]) * 0.02, p[1] + (q[1] - p[1]) * 0.02];

/* ---------- a phone and a person for "stand and aim" ---------- */
/* hard: 1 = as published for ordinary phones and careful people, more = worse.
   How it is held: the lens is 20 to 60 cm in front of the axis the body turns about. When the phone swings round the eyes (swing 1) every line of sight goes through the eyes, 10 cm in front of that axis;
   when it only tilts in the hands (swing 0) they all go through the lens. Real people do something in between, so the point that all lines go through (arm, low) lies between the two.
   o.hold: 'free' as people do it by themselves; 'elbows' elbows against the body; 'turn' the person walks round the phone; 'lens' the phone only tilts; 'eyes' it swings round the eyes; 'kind' the old, too kind phone */
export function phone(r, hard = 1, o = {}) {
  const bad = r.u() < 0.1 ? 2 : 1, hold = o.hold || 'free', kind = hold === 'kind', off = !kind && r.u() < 1 / 3 ? r.n(0, 1.15) : 0, eyes = Math.max(5, r.n(10, 2.5)); let lens = r.in(20, 60), swing = r.u(), drop = r.in(0, 28), feet = 2.5, calm = 1;
  if (hold === 'elbows') { lens = r.in(22, 42); swing = r.in(0, 0.35); drop = r.in(12, 34); calm = 0.85; } if (hold === 'turn') { lens = Math.abs(r.n(8, 8)); swing = 0; feet = 4; } if (hold === 'lens') swing = 0; if (hold === 'eyes') swing = 1;
  const arm = kind ? Math.max(0, r.n(10, 6)) : swing * Math.min(eyes, lens) + (1 - swing) * lens;
  return { hard, hold, lens, swing, cam: (r.n(0, 0.45) * bad + off) * hard, accY: r.n(0, 0.35) * bad * hard, accZ: r.n(0, 0.45) * bad * hard, /* degrees: camera not square to the phone, tilt sensor; gain2 and drift2: what adding up the turning speed by ourselves costs on top */
    gain: r.n(0, 0.8) * hard, drift: r.n(0, 1) * hard, walk: 0.35 * hard, gain2: r.n(0, 0.4) * hard, drift2: r.n(0, 0.8) * hard, /* turn sensor: per cent, degrees a minute, wandering */ hand: 0.3 * hard * calm, tap: 0.12 * hard, settle: 0.12 * hard, body: Math.max(148, Math.min(198, r.n(170, 9))),
    low: kind ? r.n(6, 5) : (1 - swing) * drop + r.n(2, 2), arm, side: kind ? 0 : r.n(0, 3), up: kind ? 0 : 5, feet: kind ? 0 : feet * hard, sway: 4 * hard * calm, bob: 2.4 * hard * calm };
}
/* the person: turns to points one after the other and taps. look(point [x, y, z]) → aim for the app. o.st: which spot he stands on */
export function person(r, F, at) {
  const eye = F.body * 0.936 + r.n(2, 1), swayX = r.n(0, F.sway / 2), swayY = r.n(0, F.sway / 2); let t = r.in(1, 6), last = null, turn = 0, wander = 0, zero = r.in(0, 2 * Math.PI), fx = 0, fy = 0, here = at;
  return { eye, get at() { return here; }, go(p) { here = p; fx = fy = 0; }, look(q, o = {}) {
    const dt = o.dt || r.in(2.5, 7); t += dt; wander += r.n(0, F.walk * Math.sqrt(dt / 60)); fx += r.n(0, F.feet || 0); fy += r.n(0, F.feet || 0); const bx = here[0] + swayX + fx + r.n(0, F.sway / 1.41), by = here[1] + swayY + fy + r.n(0, F.sway / 1.41), z = eye - F.low;
    /* aiming at the ceiling the arms go up and out a little, never twice the same */
    const high = q[2] > z, arm = F.arm + (high ? r.n(0, F.up || 0) : 0); let yaw = Math.atan2(q[0] - bx, -(q[1] - by)); const jz = r.n(0, F.bob) + (high ? r.n(0, (F.up || 0) / 2) : 0), jt = r.n(0, F.bob) + (F.side || 0), px = bx + Math.sin(yaw) * arm + jt * Math.cos(yaw), py = by - Math.cos(yaw) * arm + jt * Math.sin(yaw);
    const back = Math.hypot(q[0] - bx, q[1] - by) < arm + 8; yaw = back ? yaw : Math.atan2(q[0] - px, -(q[1] - py)); const el = Math.atan2(q[2] - z - jz, Math.max(8, Math.hypot(q[0] - px, q[1] - py))); if (last !== null) turn += Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)); last = yaw;
    const hand = Math.hypot(F.hand, F.tap), mel = el / RAD + F.cam + F.accZ * Math.cos(el) + F.accY * Math.sin(el) + r.n(0, hand) + r.n(0, F.settle), bend = F.magnet ? F.magnet * Math.sin(yaw * 1 + F.pole) : 0, yG = turn / RAD * (1 + F.gain / 100) + F.drift * t / 60 + wander, jy = r.n(0, hand) / Math.cos(el); const q1 = v => Math.round(v * 10) / 10 * RAD;
    return { yaw: q1(yG + bend + jy) + zero, el: q1(mel), t, turn: turn, yawG: q1(yG + jy + turn / RAD * F.gain2 / 100 + F.drift2 * t / 60) + zero }; }, wait(s) { t += s; } };
}

/* ---------- a phone that knows the real room ---------- */
export function arPhone(r, hard = 1) { const k = r.u() < 0.1 ? 2 : 1; return { hard, scale: 1 + r.n(0, 0.0085) * k * hard, floor: r.n(0, 0.8) * hard, creep: 0.009 * hard, twist: r.n(0, 0.35) * hard, hand: 0.24 * hard, jitter: 0.5 * hard }; }
export function walker(r, F, P, h) {
  let pos = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length), way = 0, dx = 0, dy = 0, t = 0; const z0 = r.in(120, 150), org = pos.slice();
  return { get way() { return way; },
    /* a wall that the phone has found by itself: the middle of what it saw of it and the direction square to it, both a little off. It is learnt while walking, so it carries the drift of that moment */
    wall(a, b) { const l = D(a, b), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], w = r.in(0.3, 0.7), turn = r.n(0, 0.5 * F.hard) * RAD, off = r.n(0, 1.3 * F.hard), c0 = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; way += Math.max(0, D(pos, c0) - 200) * 1.15 + 40; dx += r.n(0, F.creep) * 200; dy += r.n(0, F.creep) * 200; t += 4; const tw = F.twist * way / 1000 * RAD, c = Math.cos(tw), s = Math.sin(tw), m = [(c0[0] - u[1] * off - org[0]) * F.scale, (c0[1] + u[0] * off - org[1]) * F.scale], n = [-u[1] * Math.cos(turn) - u[0] * Math.sin(turn), u[0] * Math.cos(turn) - u[1] * Math.sin(turn)];
      return { p: [m[0] * c - m[1] * s + dx, m[0] * s + m[1] * c + dy], n: [n[0] * c - n[1] * s, n[0] * s + n[1] * c], t, way }; },
    look(q, o = {}) { // walks to about 1.2 to 2.4 m from the corner, then aims
    const want = r.in(120, 240) * (o.near || 1), mid = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length), to = D(mid, q) > want ? [q[0] + (mid[0] - q[0]) / D(mid, q) * want, q[1] + (mid[1] - q[1]) / D(mid, q) * want] : mid, step = D(pos, to); pos = to; way += step * 1.15; dx += r.n(0, F.creep) * Math.sqrt(step * 260); dy += r.n(0, F.creep) * Math.sqrt(step * 260); t += 2 + step / 80; const lens = [pos[0] + r.n(0, 12), pos[1] + r.n(0, 12), z0 + r.n(0, 6)], tw = F.twist * way / 1000 * RAD;
    const yaw = Math.atan2(q[0] - lens[0], -(q[1] - lens[1])), el = Math.atan2(q[2] - lens[2], Math.hypot(q[0] - lens[0], q[1] - lens[1])), m = [(lens[0] - org[0]) * F.scale, (lens[1] - org[1]) * F.scale], c = Math.cos(tw), s = Math.sin(tw); return { yaw: yaw + tw + r.n(0, F.hand) * RAD / Math.cos(el), el: el + r.n(0, F.hand) * RAD, t, way, o: [m[0] * c - m[1] * s + dx + r.n(0, F.jitter), m[0] * s + m[1] * c + dy + r.n(0, F.jitter), lens[2] * F.scale + F.floor + r.n(0, F.jitter)] };
  } };
}
export const mid = (L, q = 0.5) => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : NaN; };

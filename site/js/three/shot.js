/* The picture worth sending: finds the good angle and the good light by itself, puts the sizes on the tape at the edge.
     angle(room, asp) → { yaw, pitch } ;  light(room, yaw) → for Painter.setLight ;  shot(room, o) → Blob (JPEG) */
import { Painter } from './gl.js';
import { Stage } from './stage.js';
import { drawFlat } from './flat.js';
import { clean, walls, bounds, corners, parts, inside, isWindow, onWall, project, clamp, signedArea, FLAT, roleOf, upOf, RAD, FONT, TAPE, INK, el } from './base.js';
import { holes, lit, floorHours, sunNow, towards } from './sun.js';

const PAPER = '#F4EEE2', SOFT = '#5E5748';
/* pieces with a front, and how much one wants to see them */
const WANT = { sofa: 1.7, corner: 1.8, bed: 1.8, single: 1.4, crib: 1.1, armchair: 1.1, tv: 1, desk: 1.2, dining: 1.4, round: 1.2, piano: 1.2, bookcase: 0.9, wardrobe: 0.6, coffee: 0.6, plant: 0.5, island: 1.2, bath: 1.3 }, BY = { sofa: 1.7, bed: 1.6, chair: 1.1, tv: 1, desk: 1.2, table: 1.3 }, want = it => WANT[it.kind] || BY[roleOf(it)] || 0.5, ROUND = new Set(['round', 'coffee', 'dining', 'plant', 'lamp', 'pouf', 'rug', 'island', 'chair']);
const spotOf = room => { const b = bounds(room.poly); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }, NOPAD = { l: 0, r: 0, t: 0, b: 0 };
/* does a box of the furniture lie on the straight way from p towards the camera? */
const hidden = (boxes, own, p, v) => boxes.some(q => { if (q.id === own || q.up + q.h <= p[1]) return false; const c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD), dx = p[0] - q.x, dy = p[2] - q.y, o = [dx * c + dy * s, p[1], -dx * s + dy * c], d = [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], B = [[-q.w / 2, q.w / 2], [q.up, q.up + q.h], [-q.d / 2, q.d / 2]]; let a = 0, z = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < B[i][0] || o[i] > B[i][1]) return false; continue; } let u = (B[i][0] - o[i]) / d[i], w = (B[i][1] - o[i]) / d[i]; if (u > w) [u, w] = [w, u]; a = Math.max(a, u); z = Math.min(z, w); } return a < z - 0.5; });
export function score(room, yaw, pitch, asp) {
  const v = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], g = [Math.sin(yaw), Math.cos(yaw)], ws = walls(room.poly), solid = room.items.filter(i => !FLAT(i.kind)), boxes = solid.flatMap(i => parts(i).map(q => ({ ...q, id: i.id, h: i.h, up: upOf(i) }))); let s = 0, back = 0; // back: tall pieces that turn their back to us
  for (const it of solid) { const w = want(it) * clamp(Math.sqrt(it.w * it.d) / 130, 0.5, 1.4), f = -Math.sin(it.r * RAD) * g[0] + Math.cos(it.r * RAD) * g[1], P = corners({ ...it, w: it.w * 0.8, d: it.d * 0.8 }).concat([[it.x, it.y]]), seen = P.filter(p => !hidden(boxes, it.id, [p[0], upOf(it) + it.h * 0.8, p[1]], v)).length / P.length; s += w * seen * (ROUND.has(it.kind) ? 0.85 : 0.3 + 0.7 * clamp(f * 1.2 + 0.25, 0, 1)); if (it.h > 135 && f < 0.1 && !ROUND.has(it.kind)) back += clamp(it.w * it.h / 24000, 0.3, 1.2); }
  const total = solid.reduce((a, it) => a + want(it) * clamp(Math.sqrt(it.w * it.d) / 130, 0.5, 1.4), 0) || 1; s = 3 * s / total - back; // the pieces count for three points
  for (const o of room.openings) { const w = ws[o.wall]; if (!w) continue; const k = w.n[0] * g[0] + w.n[1] * g[1]; if (k > 0.05) s += (isWindow(o) ? 0.9 : 0.15) * clamp(k * 1.6, 0, 1) * clamp(o.w / 150, 0.4, 1.2); }
  const long = ws.reduce((a, w) => (w.len > a.len ? w : a)), off = Math.abs(Math.sin(2 * (yaw - Math.atan2(long.n[0], long.n[1])))); s += 0.9 * off * off; // two walls, not one from the front
  const far = Stage.prototype.fit.call({ room, pad: NOPAD, mid: spotOf(room) }, asp, 1, yaw, pitch), b = bounds(room.poly); return s + 1.6 * Math.hypot(b[2] - b[0], b[3] - b[1]) / far * 2;
}
export function angle(room, asp = 0.9) {
  const P = asp < 1.2 ? [0.74, 0.62, 0.88] : [0.62, 0.5, 0.74], best = (L, f) => { let b = L[0], v = -1e9; for (const q of L) { const s = f(q); if (s > v) { v = s; b = q; } } return b; }, yaw = best(Array.from({ length: 48 }, (_, i) => i / 48 * 2 * Math.PI - Math.PI), y => score(room, y, P[0], asp)); return { yaw, pitch: best(P, p => score(room, yaw, p, asp) - Math.abs(p - P[0]) * 0.8) };
}
/* the light: the real sun of this home if its direction is known, else one that lies nicely on the floor */
export function light(room, yaw = 0, month = new Date().getMonth()) {
  const H = holes(room), ws = walls(room.poly), look = room.look && room.look.s || {}; if (!H.length) return { free: true }; const b = bounds(room.poly), solid = room.items.filter(i => !FLAT(i.kind)), P = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = b[0] + (b[2] - b[0]) * (i + 0.5) / 12, y = b[1] + (b[3] - b[1]) * (j + 0.5) / 12; if (inside(room.poly, x, y)) P.push([x, 1, y]); }
  const much = d => P.filter(p => lit(room, p, d, H, ws, solid)).length / P.length, L = []; if (look.n) return { alt: 38, dir: [0, -1, 0], lamps: 0.12 };
  if (look.a !== undefined) { const where = look.p || (look.l !== undefined ? look.l : 'mid'); for (const m of [month, (month + 6) % 12, 3]) { for (const [a, z] of floorHours(room, { a: look.a, where }, m)) for (let h = a; h <= z; h += 0.5) { const s = sunNow(where, m, h); if (s.alt < 7) continue; const dir = towards(s, look.a); L.push({ v: much(dir) * clamp(s.alt / 16, 0.3, 1), o: { alt: s.alt, dir, lamps: 0 } }); } if (L.some(q => q.v > 0.02)) break; } }
  else { const g = [Math.sin(yaw), Math.cos(yaw)]; for (const { w } of H) for (const a of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75]) for (const e of [0.5, 0.64]) { const t = Math.atan2(-w.n[1], -w.n[0]) + a, dir = [Math.cos(t) * Math.cos(e), Math.sin(e), Math.sin(t) * Math.cos(e)]; L.push({ v: much(dir) * (w.n[0] * g[0] + w.n[1] * g[1] > 0 ? 1.4 : 1), o: { alt: 34, dir, lamps: 0 } }); } }
  L.sort((p, q) => q.v - p.v); return L.length && L[0].v > 0.004 ? L[0].o : look.a === undefined ? { free: true } : { alt: 38, dir: [0, -1, 0], lamps: 0.12 };
}

/* a stage without a page: for pictures and films. st.p.end() when done */
export const poses = items => new Map(items.map(i => [i.id, { x: i.x, y: i.y, r: i.r, k: 1, lift: 0 }]));
export function mini(room, w = 8, h = 8) {
  const R = clean(room), cv = el('canvas', '', { width: w, height: h }), p = new Painter(cv, {}), st = Object.assign(Object.create(Stage.prototype), { p, cv, o: {}, calm: true, cam: { yaw: -0.52, pitch: 0.74, zoom: 1, pan: [0, 0] }, pad: { ...NOPAD }, in: 0, inTo: 0, hot: null, me: {}, alive: false, raf: 0 });
  st.show = r => { const c = clean(r); st.room = c; st.pose = poses(c.items); p.setRoom(c); p.setItems(c.items, st.pose); st.walls(); st.face(st.cam.yaw); }; st.face = yaw => { st.cut = st.ws.map(q => (q.n[0] * Math.sin(yaw) + q.n[1] * Math.cos(yaw) >= -0.08 ? 1 : 0)); }; st.show(R); return st;
}

/* as large as the place allows, and in the middle of it. box: { l, r, t, b } free edge in dots */
export function frame(st, W, H, cam, box) {
  const L = [], g = [Math.sin(cam.yaw), Math.cos(cam.yaw)]; st.ws.forEach(w => { const up = w.n[0] * g[0] + w.n[1] * g[1] >= -0.08; for (const s of [0, w.len]) { const p = onWall(w, s, up ? -12 : -44); L.push([p[0], -9, p[1]]); if (up) L.push([p[0], st.room.h + 3, p[1]]); } });
  const c = { zoom: 1, pan: [0, 0], ...cam, shift: [0, 0] }, a = [box.l / W * 2 - 1, 1 - box.r / W * 2, box.b / H * 2 - 1, 1 - box.t / H * 2], pad = st.pad; st.pad = { ...NOPAD };
  for (let i = 0; i < 6; i++) { const { M } = st.look(W, H, c), q = [9, -9, 9, -9]; for (const p of L) { const [x, y] = project(M, ...p); q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); q[2] = Math.min(q[2], y); q[3] = Math.max(q[3], y); } c.zoom *= Math.max((q[1] - q[0]) / (a[1] - a[0]), (q[3] - q[2]) / (a[3] - a[2])); if (i > 2) { c.shift = [c.shift[0] + (a[0] + a[1] - q[0] - q[1]) / 2, c.shift[1] + (a[2] + a[3] - q[2] - q[3]) / 2]; } }
  st.pad = pad; return c;
}

/* ---- the sheet around the picture ---- */
const font = (c, f, weight = 600) => { c.font = `${weight} ${f}px ${FONT}`; }, fit = (c, s, max, f, weight) => { do font(c, f, weight); while (c.measureText(s).width > max && (f -= 1) > 12); return f; };
/* the yellow tape along the lower edge with the size of the room; ticks every so many dots */
export function band(c, W, y, h, left, right, small) {
  c.fillStyle = TAPE; c.fillRect(0, y, W, h); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, y, W, h * 0.3); c.fillStyle = INK; const u = h / 11; for (let i = 0, x = u; x < W; i++, x += u) c.fillRect(x, y + h - h * (i % 10 === 9 ? 0.3 : i % 5 === 4 ? 0.22 : 0.13), Math.max(1.5, h * 0.016), h * 0.4);
  c.fillStyle = TAPE; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const f = fit(c, left, W * 0.62, h * 0.66, 700), wl = c.measureText(left).width, base = y + h * 0.66; c.fillStyle = INK; c.fillText(left, h * 0.42, base); if (small) { font(c, f * 0.6); c.fillText(small, h * 0.42 + wl + h * 0.3, base, W * 0.24); } if (right) { c.textAlign = 'right'; font(c, h * 0.4); c.fillText(right, W - h * 0.38, base); c.textAlign = 'left'; }
}
/* small round samples of the colours with their names: "which colour is that?" is the first question */
function samples(c, L, x, y, f, max) { c.textBaseline = 'alphabetic'; c.textAlign = 'left'; for (; ; f--) { font(c, f); if (f < 10 || (L.reduce((s, q) => s + f * 1.45 + c.measureText(q.n).width + f * 1.2, 0) - f * 1.2 <= max)) break; } for (const q of L) { c.beginPath(); c.arc(x + f * 0.5, y - f * 0.33, f * 0.5, 0, 7); c.fillStyle = q.c; c.fill(); c.lineWidth = f * 0.05; c.strokeStyle = 'rgba(22,19,10,.55)'; c.stroke(); c.fillStyle = SOFT; c.fillText(q.n, x + f * 1.35, y); x += f * 2.55 + c.measureText(q.n).width; } }
const plate = (c, s, x, y, f) => { font(c, f, 700); const w = c.measureText(s).width; c.fillStyle = TAPE; c.fillRect(x, y, w + f * 0.9, f * 1.4); c.fillStyle = '#8A9391'; c.fillRect(x, y - f * 0.08, f * 0.14, f * 1.56); c.fillStyle = INK; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillText(s, x + f * 0.5, y + f * 1.05); };

export const FORMS = { tall: [1200, 1500], wide: [1600, 900], pair: [1200, 1500] };
/* o: form 'tall' | 'wide' | 'pair', title; size text and mark: left, small, mark; samples [{ c, n }]; before (room), words [before, after];
      stage: an open view whose own angle and light are wanted; flat: draw from above (no 3D); w: smaller for a preview; passes, limit */
export async function shot(room, o = {}) {
  const form = FORMS[o.form] ? o.form : 'tall', k = (o.w || FORMS[form][0]) / FORMS[form][0], W = Math.round(FORMS[form][0] * k), H = Math.round(FORMS[form][1] * k), cv = el('canvas', '', { width: W, height: H }), c = cv.getContext('2d', { alpha: false }), wide = form === 'wide', bh = Math.round((wide ? 84 : 104) * k), top = H - bh; let st = null, own = o.stage;
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H); const R = clean(room), pair = form === 'pair' && o.before, list = pair ? [o.before, room] : [room], ph = pair ? Math.floor(top / 2) : top, asp = W / ph, th = pair ? 0 : (wide ? 96 : 214) * k;
  try {
    const cam = own ? null : angle(R, asp), L = own ? null : light(R, cam.yaw), into = own && own.in > 0.5; if (!own && !o.flat) { try { st = o.st || mini(R); } catch (e) { st = null; } }
    for (let i = 0; i < list.length; i++) {
      const y = i * ph; if (st) { if (i || pair || o.st) st.show(list[i]); const q = await st.take(W, ph, { cam: frame(st, W, ph, cam, { l: 44 * k, r: 44 * k, t: th + 34 * k, b: 34 * k }), light: L, passes: o.passes || 48, limit: o.limit || (pair ? 5000 : 8000) }); c.drawImage(q, 0, y); }
      else if (own && !own.lost && !pair) { const q = await own.take(W, ph, { passes: o.passes || 48, limit: 8000, pad: { l: 10 * k, r: 10 * k, t: th + 10 * k, b: 20 * k } }); c.drawImage(q, 0, 0); }
      else drawFlat(c, clean(list[i]), { x: 20 * k, y: y + 20 * k + th, w: W - 40 * k, h: ph - 40 * k - th });
      if (pair) { plate(c, o.words[i], 40 * k, y + 34 * k, 50 * k); if (!i) { c.fillStyle = 'rgba(22,19,10,.18)'; c.fillRect(40 * k, ph - 1, W - 80 * k, Math.max(1, 2 * k)); } }
    }
    if (!into && !pair) { c.fillStyle = INK; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; if (o.title) { fit(c, o.title, W * (wide ? 0.3 : 0.86), (wide ? 74 : 104) * k, 700); c.fillText(o.title, 48 * k, (wide ? 96 : 134) * k); } if (o.samples && o.samples.length) samples(c, wide ? o.samples.slice(0, 1) : o.samples, 50 * k, (wide ? 150 : 200) * k, Math.round((wide ? 32 : 40) * k), W - 100 * k); if (wide && o.samples) o.samples.slice(1).forEach((q, i) => samples(c, [q], 50 * k, (198 + i * 48) * k, Math.round(32 * k), W * 0.3)); } band(c, W, top, bh, o.left || '', o.mark || '', o.small || '');
  } finally { if (st && !o.st) st.p.end(); }
  if (o.canvas) return cv; return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', 0.92));
}
export const areaOf = room => Math.abs(signedArea(room.poly)) / 1e4;

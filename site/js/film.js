/* Moving day in six seconds: the pieces go from where they stand to the better places, one after the other, while the gained
   centimetres run out on the yellow tape. Everything is drawn and recorded on the phone.
     can() → Promise<boolean>
     film(before, after, moves, words, o?) → Promise<Blob>: video/mp4 or video/webm, or image/jpeg (before and after) where recording is missing
       o.gain { key, from, to } as the engine gives it; without it the engine is asked, and without an answer no centimetres are shown
       o.el shows the film while it is made; o.still asks for the picture; o.calm hides the motion; o.signal can stop it */
import { Painter } from './three/gl.js';
import { Stage } from './three/stage.js';
import { drawFlat } from './three/flat.js';
import { clean, walls, bounds, parts, overlap, inside, spin, corners, clamp, lerp, ease, wording, el, css, FLAT, FONT, TAPE, INK } from './three/base.js';

const W = 720, H = 1280, RH = 760, RY = 176, LEN = 6, GO = 0.9, END = 4.6, PAPER = '#F4EEE2', SOFT = '#6A6252';
const TYPES = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
export const kind = () => { try { return typeof MediaRecorder === 'function' && HTMLCanvasElement.prototype.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) || '' : ''; } catch (e) { return ''; } };
export const can = () => { css(); return Promise.resolve(!!document.createElement('canvas').getContext('2d')); };
const frame = () => new Promise(r => requestAnimationFrame(r));

/* the way a piece takes: straight, else round one corner, else carried over what is in the way */
export function way(room, items, it, from, to) {
  if (FLAT(it.kind)) return { P: [from, to], lift: 0, hit: 0 }; const solid = items.filter(o => o.id !== it.id && !FLAT(o.kind)).flatMap(o => parts(o).map(p => ({ ...p, top: o.h }))), roads = [[from, to], [from, { x: to.x, y: from.y }, to], [from, { x: from.x, y: to.y }, to]]; const all = [];
  for (const P of roads) { let hit = 0, top = 0, wall = 0; for (let i = 0; i <= 24; i++) { const q = along(P, from, to, i / 24, it.kind), mine = parts({ ...it, ...q }); for (const a of mine) { for (const b of solid) { const o = overlap(a, b); if (o > 1.5) { hit += o; top = Math.max(top, b.top); } } for (const c of corners(a)) if (!inside(room.poly, c[0], c[1])) { const s = room.poly.length && Math.min(...walls(room.poly).map(w => Math.abs((c[0] - w.a[0]) * w.n[0] + (c[1] - w.a[1]) * w.n[1]))); if (s > 3) wall += s; } } } all.push({ P, hit: hit + wall, top, wall }); if (!all[all.length - 1].hit) break; }
  const best = all.find(q => !q.hit) || all.find(q => !q.wall) || all[0]; // what must be carried is carried straight
  return { P: best.P, hit: best.hit, lift: best.top ? clamp(best.top + 8, 20, Math.max(20, room.h - it.h - 4)) : 0 };
}
function along(P, from, to, u, kind) { const l = P.slice(1).map((q, i) => Math.hypot(q.x - P[i].x, q.y - P[i].y)), L = l.reduce((a, b) => a + b, 0) || 1; let s = u * L, i = 0; while (i < l.length - 1 && s > l[i]) s -= l[i++]; const k = l[i] ? clamp(s / l[i], 0, 1) : 1, a = P[i], b = P[i + 1]; return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), r: from.r + spin(kind, from.r, to.r) * ease(clamp(u * 1.4 - 0.2, 0, 1)) }; }

/* where every piece is at time u (0…1 of the moving part). Exported for the test. */
export function script(before, after, moves) {
  const A = clean(before), B = clean(after), at = p => ({ x: +p.x || 0, y: +p.y || 0, r: +p.r || 0 }), state = new Map(A.items.map(i => [i.id, { ...i }])); let M = (moves || []).filter(m => m && state.has(m.id) && m.from && m.to).map(m => ({ id: m.id, from: at(m.from), to: at(m.to) }));
  if (!M.length) M = A.items.map(i => ({ i, o: B.items.find(q => q.id === i.id) })).filter(q => q.o && (Math.hypot(q.o.x - q.i.x, q.o.y - q.i.y) > 1 || Math.abs(spin(q.i.kind, q.i.r, q.o.r)) > 1)).sort((p, q) => p.i.w * p.i.d - q.i.w * q.i.d).map(q => ({ id: q.i.id, from: at(q.i), to: at(q.o) }));
  M.forEach(m => { const it = state.get(m.id); m.it = it; Object.assign(m, way(A, [...state.values()], it, m.from, m.to)); state.set(m.id, { ...it, ...m.to }); m.len = 0.4 + Math.min(1.1, Math.hypot(m.to.x - m.from.x, m.to.y - m.from.y) / 210) + Math.abs(spin(it.kind, m.from.r, m.to.r)) / 300; }); const sum = M.reduce((s, m) => s + m.len, 0) || 1; let s = 0; for (const m of M) { m.a = s / sum; s += m.len; m.b = s / sum; }
  const fresh = B.items.filter(i => !A.items.some(q => q.id === i.id)), gone = new Set(A.items.filter(i => !B.items.some(q => q.id === i.id)).map(i => i.id)), items = [...A.items, ...fresh];
  const pose = u => { const P = new Map(items.map(i => [i.id, { x: i.x, y: i.y, r: i.r, k: gone.has(i.id) ? 1 - ease(u) : fresh.includes(i) ? ease(u) : 1, lift: 0 }])); for (const m of M) { if (u < m.a) continue; const q = clamp((u - m.a) / (m.b - m.a), 0, 1), e = ease(q), g = along(m.P, m.from, m.to, e, m.it.kind); Object.assign(P.get(m.id), g, { lift: m.lift * ease(clamp(q * 3.4, 0, 1)) * ease(clamp((1 - q) * 3.4, 0, 1)) }); } return P; };
  return { A, B, M, items, pose };
}

/* the walking space before and after, if the app's engine can say */
async function measure(a, b) { try { const E = await import('./engine.js'), [p, q] = await Promise.race([Promise.all([E.check(a), E.check(b)]), new Promise((r, no) => setTimeout(() => no(new Error('slow')), 6000))]), x = p.walk && p.walk.cm, y = q.walk && q.walk.cm; if (x > 0 && y - x >= 5) return { key: 'pass', from: x, to: y }; } catch (e) { /* then without centimetres */ } return null; }

export async function film(before, after, moves, words, o = {}) {
  css(); const t = wording(words), s = script(before, after, moves), stop = () => { if (o.signal && o.signal.aborted) throw new DOMException('stopped', 'AbortError'); }, gain = o.gain === undefined ? await measure(before, after) : o.gain, type = o.still ? '' : kind(); stop(); if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const room = await rooms(s, o, !type); try { stop(); if (type) { try { const b = await record(s, room, gain, t, type, o, stop); if (b && b.size > 5000) return b; } catch (e) { if (e.name === 'AbortError') throw e; } } return await card(s, room, gain, t); } finally { room.end(); }
}

/* the room in 3D, or drawn flat where 3D is missing or too slow to be recorded */
async function rooms(s, o, still) {
  let p = null; const S = { A: s.A, B: s.B }, draw = { flat: (c, x, y, w, h, pose) => drawFlat(c, { ...s.A, items: s.items }, { x, y, w, h, pose }), end() { if (p) p.end(); } }; if (o.flat) return draw;
  try {
    const cv = el('canvas', '', { width: W, height: RH }); p = new Painter(cv, {}); p.setRoom({ ...s.A, items: s.A.items }); const st = Object.assign(Object.create(Stage.prototype), { room: s.A, p, cam: { yaw: -0.6, pitch: 0.92, zoom: 1, pan: [0, 0] }, pad: { l: 0, r: 0, t: 0, b: 0 }, in: 0, inTo: 0, hot: null, me: {}, pose: null }); st.walls(); const face = yaw => st.ws.forEach((w, i) => { st.cut[i] = w.n[0] * Math.sin(yaw) + w.n[1] * Math.cos(yaw) >= -0.08 ? 1 : 0; }); face(-0.52);
    const set = (u, pose) => { st.cam.yaw = lerp(-0.6, -0.44, ease(u)); p.setItems(s.items, pose); }; draw.live = (u, pose) => { set(u, pose); p.draw({ ...st.view(W, RH), w: W, h: RH }); return cv; }; draw.still = async (u, w = W, h = RH, n = 24) => { set(u, s.pose(u)); return p.still(st.view(w, h), w, h, n); };
    if (!still) { draw.live(0, s.pose(0)); const g = p.gl, b = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); const t0 = performance.now(); for (let i = 0; i < 5; i++) { draw.live(i / 5, s.pose(i / 5)); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); } if ((performance.now() - t0) / 5 > 27) { draw.live = draw.still = null; return draw; } }
    draw.first = await draw.still(0); draw.last = await draw.still(1);
  } catch (e) { draw.live = draw.still = draw.first = draw.last = null; } return draw;
}

function paint(c, s, room, gain, t, time) {
  const u = clamp((time - GO) / (END - GO), 0, 1), P = s.pose(u); c.globalAlpha = 1; c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  if (room.live) { const fa = clamp(1 - (time - GO + 0.3) / 0.3, 0, 1), fb = clamp((time - END) / 0.35, 0, 1); if (fa < 1 && fb < 1) c.drawImage(room.live(u, P), 0, RY); c.globalAlpha = fa || fb; if (fa || fb) c.drawImage(fa ? room.first : room.last, 0, RY); c.globalAlpha = 1; } else room.flat(c, 24, RY, W - 48, RH, P);
  /* the big word turns over when the last piece stands */
  const k = clamp((time - END + 0.15) / 0.35, 0, 1); c.fillStyle = INK; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; big(c, t(k < 0.5 ? 'film_before' : 'film_after'), 44, 138, 112, 1 - Math.abs(k - 0.5) * 2); ribbon(c, gain, s, t, ease(u), 992, 122, W);
}
function big(c, s, x, y, f, off = 0, max = W - 88) { c.save(); c.globalAlpha = 1 - off; c.font = `600 ${f}px ${FONT}`; const w = c.measureText(s).width; if (w > max) c.font = `600 ${f * max / w}px ${FONT}`; c.fillText(s, x, y); c.restore(); }
const whole = v => Math.floor(v + 0.05);
/* the yellow tape comes out of the left edge; the number at its end is the space you can walk through */
function ribbon(c, gain, s, t, e, y, h, width) {
  const n = s.M.length, count = t(n === 1 ? 'film_moves1' : 'film_moves', { n }); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  if (gain && gain.key === 'pass' && gain.from >= 0 && gain.to > gain.from) {
    const a = whole(gain.from), b = whole(gain.to), v = lerp(a, b, e), px = (width - 60) / Math.max(b, 60), L = Math.max(h * 1.5, v * px); c.fillStyle = TAPE; c.fillRect(0, y, L, h); c.fillStyle = INK; const text = String(Math.round(v)), f = h * 0.86; c.font = `600 ${f}px ${FONT}`; const w = c.measureText(text).width, free = L - w - h * 0.42; for (let i = 1; i * px < L - 3; i++) { if (px < 4.6 && i % 5) continue; const q = i % 10 === 0 ? 0.4 : i % 5 === 0 ? 0.28 : 0.15; if (i * px < free) c.fillRect(i * px - 1, y, i % 10 ? 2 : 3, h * q); } c.fillText(text, L - w - h * 0.2, y + h * 0.82); c.fillRect(L - 5, y - h * 0.07, 10, h * 1.14);
    c.font = `600 ${h * 0.24}px ${FONT}`; for (let i = 10; i * px < free - h * 0.25; i += 10) c.fillText(String(i), i * px + 6, y + h * 0.4); big(c, t('film_pass'), 44, y + h + 62, 50); if (n) { c.fillStyle = SOFT; big(c, count, 44, y + h + 116, 38); } return;
  }
  const key = gain && 'k_' + gain.key, line = key ? t(key, { from: whole(gain.from), to: whole(gain.to) }) : ''; c.fillStyle = TAPE; c.fillRect(0, y, lerp(h * 2, width, e), h); c.fillStyle = INK; for (let x = 9; x < lerp(h * 2, width, e); x += 9) c.fillRect(x, y, x % 90 ? 2 : 3, h * (x % 90 ? 0.14 : 0.3)); big(c, count, 44, y + h * 0.84, h * 0.56, 0, width - 88); if (line && line !== key) big(c, line, 44, y + h + 62, 44);
}

async function record(s, room, gain, t, type, o, stop) {
  const cv = el('canvas', 'film-cv' + (o.el && !o.calm ? '' : ' x-hide'), { width: W, height: H }), c = cv.getContext('2d', { alpha: false }); (o.el || document.body).append(cv); let note = null; if (o.el) { note = el('p', 'x-root film-say', { role: 'status' }); note.textContent = t('film_making'); o.el.append(note); }
  try {
    paint(c, s, room, gain, t, 0); const stream = cv.captureStream(30), R = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4500000 }), bits = []; let bad = null; R.ondataavailable = e => { if (e.data && e.data.size) bits.push(e.data); }; R.onerror = e => { bad = e.error || new Error('recorder'); }; const ended = new Promise(r => { R.onstop = r; }); R.start(1000); let time = 0, last = performance.now();
    while (time < LEN + 0.12) { await frame(); stop(); if (bad) throw bad; const now = performance.now(), gap = now - last; last = now; if (document.hidden || gap > 700) { if (R.state === 'recording') R.pause(); while (document.hidden) await new Promise(r => setTimeout(r, 120)); if (R.state === 'paused') R.resume(); last = performance.now(); continue; } time += gap / 1000; paint(c, s, room, gain, t, Math.min(time, LEN)); if (note) note.style.setProperty('--p', Math.min(1, time / LEN)); }
    if (R.state !== 'inactive') R.stop(); await ended; stream.getTracks().forEach(k => k.stop()); return new Blob(bits, { type: (R.mimeType || type).split(';')[0] });
  } finally { cv.remove(); if (note) note.remove(); }
}

/* before above, after below: for phones that cannot record */
async function card(s, room, gain, t) {
  const w = 1080, h = 1440, cv = el('canvas', '', { width: w, height: h }), c = cv.getContext('2d'), half = h / 2; c.fillStyle = PAPER; c.fillRect(0, 0, w, h);
  for (const i of [0, 1]) { const y = i * half, x = 296, rw = w - x, rh = half - 20; if (room.still) c.drawImage(await room.still(i, rw, rh, 32), x, y + 10); else room.flat(c, x, y + 24, rw - 24, rh - 24, s.pose(i)); c.fillStyle = INK; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; big(c, t(i ? 'film_after' : 'film_before'), 40, y + 130, 104, 0, 300);
    if (gain && gain.key === 'pass') { const v = whole(i ? gain.to : gain.from), L = Math.max(120, 300 * v / Math.max(gain.to, gain.from, 1)); c.fillStyle = TAPE; c.fillRect(0, y + 176, L, 88); c.fillStyle = INK; for (let k = 6; k < L; k += 6) c.fillRect(k, y + 176, 1.5, k % 60 ? 10 : 24); c.font = `600 76px ${FONT}`; c.fillText(String(v), L - c.measureText(String(v)).width - 18, y + 250); c.fillRect(L - 4, y + 170, 8, 100); big(c, t('film_pass'), 40, y + 318, 38, 0, 260); } }
  c.fillStyle = INK; c.fillRect(40, half - 1, w - 80, 2); return new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
}

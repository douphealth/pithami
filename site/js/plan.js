/* The drawing on the screen and the fingers on it.
   What is touched is decided once, when the finger goes down; from 6 px on the thing moves one to one with the finger. */
import { mark } from './units.js';
import { walls, onWall, bounds, corners, toLocal, dist, clamp, nearest, turn } from './geom.js';
import { parts, flat, KINDS, make } from './catalog.js';
import { leaves, gaps, snap, blocked, pushIn, addOpening, moveOpening } from './fit.js';
import { pushWall } from './push.js';
import { tint } from './look-plan.js';
import { palette, shell, floor, paint, opening, piece, tuck, shadow, placed, outline, trace, tape, tapeCase, wallTapes, person, order, T } from './draw.js';
import { metres, t } from './words.js';

const START = 6, now = () => performance.now(), ease = k => 1 - Math.pow(1 - k, 3), DEG = Math.PI / 180;
export const buzz = ms => { try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(ms); } catch { } };
const sheet = () => document.createElement('canvas');

/* the two edges that make the narrowest spot: nearest edge, and the nearest one on the other side */
export function pinchPoints(room, at) {
  const E = walls(room.poly).map(w => [w.a, w.b]); for (const it of room.items) if (!flat(it)) for (const q of parts(it)) { const C = corners(q); for (let i = 0; i < 4; i++) E.push([C[i], C[(i + 1) % 4]]); }
  const P = E.map(e => nearest(e[0], e[1], at[0], at[1])).map(p => ({ p, d: dist(p, at) })).sort((a, b) => a.d - b.d), a = P[0]; if (!a || a.d < 0.01) return null;
  const v = [(a.p[0] - at[0]) / a.d, (a.p[1] - at[1]) / a.d], b = P.find(q => q.d > 0.01 && ((q.p[0] - at[0]) * v[0] + (q.p[1] - at[1]) * v[1]) / q.d < -0.35); if (!b) return null; const q = E.map(e => nearest(e[0], e[1], a.p[0], a.p[1])).find(p => dist(p, b.p) < 25 && dist(p, a.p) > 5); return [a.p, q || b.p];
}

/* the first screen shows at once what a room of this size can hold. Only an example: it is drawn, never saved, and gone on the next screen */
export function example(room, poly) {
  const b = bounds(poly), W = b[2] - b[0], H = b[3] - b[1], R = { ...room, poly, items: [] }, sw = [228, 185, 140].find(v => v <= W - 56) || 0, out = [], sd = sw > 150 ? 95 : 85, sx = clamp(W * 0.42, sw / 2 + 8, W - sw / 2 - 8), tw = Math.min(160, W - 150), big = W >= 590 && H >= 300;
  const put = (kind, x, y, r, w, d, o) => { const i = make(kind, { id: 'x' + out.length + kind, x: b[0] + x, y: b[1] + y, r, w, d, ...o }); if (!blocked(R, i).length) { out.push(i); R.items.push(i); } };
  if (sw && H >= 270) put('rug', sx, sd + 58, 0, Math.min(236, W - 60), 150); if (sw && H >= 215) put('sofa', sx, sd / 2, 0, sw, sd); if (sw && H >= 280) put('coffee', sx, sd + 72, 0, 105, 52); if (tw >= 90 && H >= 215) put('tv', clamp(sx, tw / 2 + 8, W - 108 - tw / 2), H - 20, 180, tw, 40); if (W >= 380 && H >= 300 && !big) put('armchair', W - 56, sd + 68, 90, 82, 82); if (big) put('dining', W - 132, Math.min(H - 215, 150), 90, 160, 90, { seats: 4 }); if (sx - sw / 2 > 54) put('plant', 27, 27, 0, 44, 44); if (W >= 380) put('bookcase', W - 16, 52, 90, 88, 32); if (H >= 460) put('plant', 27, H - 27, 0, 44, 44); if (!out.length) put('desk', W / 2, 32, 0, Math.min(120, W - 30), 60); return out;
}

export class Plan {
  constructor(cv, on) {
    this.cv = cv; this.c = cv.getContext('2d'); this.on = on; this.A = sheet(); this.B = sheet(); this.W = this.H = 0; this.dpr = 1; this.top = 3;
    this.o = { room: null, mode: 'room', sel: null, glow: null, places: [], hot: new Set(), pass: null, dark: false, calm: false, dim: true };
    this.pose = new Map(); this.poly = null; this.v = null; this.goal = null; this.z = { k: 1, x: 0, y: 0 }; this.P = new Map(); this.g = null; this.t = {}; this.kA = this.kB = ''; this.labels = []; this.born = now(); this.speed = [];
    const ev = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', pointercancel: 'cancel', wheel: 'wheel' }; for (const k in ev) cv.addEventListener(k, e => { try { this[ev[k]](e); } catch (x) { this.g = null; this.P.clear(); on.trouble(x); } }, k === 'wheel' ? { passive: false } : undefined);
    for (const k of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'contextmenu']) cv.addEventListener(k, e => { if (e.cancelable && k !== 'touchstart') e.preventDefault(); }, { passive: false });
    cv.addEventListener('mousedown', e => { e.preventDefault(); }); // or the browser takes the cursor out of the box that a tap has just opened
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.fit()).observe(cv.parentElement); addEventListener('resize', () => this.fit()); this.fit();
  }
  get calm() { return this.o.calm; }
  /* new facts from the app; what moved glides to its new place */
  set(o) {
    const was = this.o, dragging = this.g && this.g.live; Object.assign(this.o = { ...was }, o); const r = this.o.room; if (!r) return;
    if (o.mode && o.mode !== was.mode) { this.z.k = 1; this.t.mode = now(); } if (was.guest && o.guest === false) this.t.gone = now();
    if (o.glow !== undefined && o.glow !== was.glow) { this.glow = o.glow ? { ...this.stain(o.glow.map, o.glow.item), id: o.glow.item.id, x: o.glow.item.x, y: o.glow.item.y } : null; if (this.glow && (!was.glow || was.glow.item.id !== o.glow.item.id || o.grow)) this.t.glow = now(); }
    if (o.sel !== undefined && o.sel !== was.sel) this.touched = null;
    if (!dragging && (o.room || o.mode)) this.aim(!was.room || was.room.id !== r.id || o.jump); this.ask();
  }
  /* start a glide of pieces, corners and view to where they belong */
  aim(jump) {
    const r = this.o.room, from = { poly: this.poly, v: this.v, pose: new Map(this.pose) }, fly = this.o.calm || jump ? 0 : 340; this.goal = this.fitted(bounds(r.poly)); this.from = null; const same = from.poly && from.poly.length === r.poly.length;
    if (!fly || !from.v || !same) { this.poly = r.poly; this.v = this.goal; for (const i of r.items) this.pose.set(i.id, { x: i.x, y: i.y, r: i.r }); } else { this.from = from; this.t.fly = now(); for (const i of r.items) if (!from.pose.has(i.id)) from.pose.set(i.id, this.o.birth && this.o.birth.id === i.id ? this.o.birth : { x: i.x, y: i.y, r: i.r }); }
    for (const id of [...this.pose.keys()]) if (!r.items.some(i => i.id === id)) this.pose.delete(id);
  }
  glide(n) {
    const r = this.o.room; if (!this.from) { for (const i of r.items) { const p = this.pose.get(i.id); if (!p) { this.pose.set(i.id, { x: i.x, y: i.y, r: i.r }); continue; } p.x = i.x; p.y = i.y; const d = ((i.r - p.r) % 360 + 540) % 360 - 180; if (Math.abs(d) < 0.6 || this.o.calm) p.r = i.r; else { p.r += d * 0.3; this.ask(); } } this.poly = r.poly; this.v = this.goal && !(this.g && this.g.hold) ? this.goal : this.v; return; }
    const k = ease(clamp((n - this.t.fly) / 340, 0, 1)), f = this.from, L = (a, b) => a + (b - a) * k; this.poly = r.poly.map((p, i) => [L(f.poly[i][0], p[0]), L(f.poly[i][1], p[1])]); this.v = { s: L(f.v.s, this.goal.s), x: L(f.v.x, this.goal.x), y: L(f.v.y, this.goal.y) };
    for (const i of r.items) { const a = f.pose.get(i.id) || i, d = ((i.r - a.r) % 360 + 540) % 360 - 180; this.pose.set(i.id, { x: L(a.x, i.x), y: L(a.y, i.y), r: a.r + d * k }); } if (k >= 1) { this.from = null; for (const i of r.items) this.pose.set(i.id, { x: i.x, y: i.y, r: i.r }); } this.ask();
  }
  fit() {
    const b = this.cv.parentElement.getBoundingClientRect(), W = Math.max(40, Math.round(b.width)), H = Math.max(40, Math.round(b.height)), dpr = Math.min(this.top, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / (W * H))); if (W === this.W && H === this.H && dpr === this.dpr) return;
    this.W = W; this.H = H; this.dpr = dpr; for (const q of [this.cv, this.A, this.B]) { q.width = Math.round(W * dpr); q.height = Math.round(H * dpr); } this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px'; this.kA = this.kB = ''; if (this.o.room && !(this.g && this.g.hold)) { this.goal = this.fitted(bounds(this.o.room.poly)); this.v = this.goal; this.from = null; } this.frame(now());
  }
  /* the whole room as large as the free area allows, then the person's own zoom on top */
  fitted(b) {
    const size = this.o.mode === 'size', rect = this.o.room.poly.length === 4, d = this.o.dim ? (size ? 36 : 24) : 6, m = size ? 40 : 12, l = d + 4, r = rect ? m : l, tp = d + 2, bt = rect ? (size ? 40 : 18) : tp, w = b[2] - b[0] + 2 * T, h = b[3] - b[1] + 2 * T, s = Math.max(0.05, Math.min((this.W - l - r) / w, (this.H - tp - bt) / h, 2.6)), z = this.z, S = s * z.k, x = l + (this.W - l - r - w * s) / 2, y = tp + (this.H - tp - bt - h * s) / 2; if (z.k > 1) { const mx = Math.max(0, (w * S - this.W) / 2 + 40), my = Math.max(0, (h * S - this.H) / 2 + 40); z.x = clamp(z.x, -mx, mx); z.y = clamp(z.y, -my, my); return { s: S, x: this.W / 2 - w * S / 2 + z.x + (T - b[0]) * S, y: this.H / 2 - h * S / 2 + z.y + (T - b[1]) * S }; } return { s, x: x + (T - b[0]) * s, y: y + (T - b[1]) * s };
  }
  cm(x, y) { return [(x - this.v.x) / this.v.s, (y - this.v.y) / this.v.s]; }
  px(p) { return [p[0] * this.v.s + this.v.x, p[1] * this.v.s + this.v.y]; }
  spot(e) { const b = this.cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }

  /* where the finger went down: the thing itself, never "something near" when a piece is right there */
  hit(x, y, touch) {
    const r = this.o.room, [cx, cy] = this.cm(x, y), s = this.v.s, ws = walls(r.poly), m = this.o.mode, reachPx = touch ? 26 : 12;
    if (m === 'size' && r.poly.length === 4) for (const q of this.cases || []) if (Math.abs(x - q.x) < 30 && Math.abs(y - q.y) < 30) return { k: 'wall', i: q.wall };
    if (m === 'room') { for (const l of this.labels) if (Math.abs(x - l.x) < Math.max(20, l.w / 2 + 4) && Math.abs(y - l.y) < 20) return { k: 'gap', side: l.side }; const I = order(r.items).reverse(), on = I.filter(i => parts(i).some(q => { const p = toLocal(q, cx, cy); return Math.abs(p[0]) <= q.w / 2 && Math.abs(p[1]) <= q.d / 2; })); const sel = on.find(i => i.id === this.o.sel && !flat(i)); if (sel || on.length) return { k: 'item', id: (sel || on.filter(i => !flat(i)).sort((a, b) => a.w * a.d - b.w * b.d)[0] || on[0]).id };
      let best = null, bd = touch ? 22 : 8; for (const i of I) { if (flat(i)) continue; const p = toLocal(i, cx, cy), dx = Math.max(0, Math.abs(p[0]) - i.w / 2) * s, dy = Math.max(0, Math.abs(p[1]) - i.d / 2) * s, d = Math.hypot(dx, dy), small = Math.min(i.w, i.d) * s < 44; if (small && d < bd) { bd = d; best = i; } } if (best) return { k: 'item', id: best.id }; }
    let O = null, od = reachPx; for (const o of r.openings) { const w = ws[o.wall]; if (!w) continue; const p = nearest(onWall(w, o.at, -T / 2), onWall(w, o.at + o.w, -T / 2), cx, cy), d = dist(p, [cx, cy]) * s; if (d < od) { od = d; O = o; } if (o.kind === 'door' && !O || o.kind === 'balcony' && !O) for (const l of leaves(r, o, ws)) { const v = [cx - l.p[0], cy - l.p[1]]; if (Math.hypot(v[0], v[1]) < l.R && v[0] * l.u[0] + v[1] * l.u[1] > -4 && v[0] * l.n[0] + v[1] * l.n[1] > -4) { O = o; od = 0; } } }
    if (O && m !== 'size') return { k: 'open', id: O.id, kind: O.kind };
    if (m === 'room') for (let i = 0; i < this.o.places.length; i++) { const q = toLocal({ ...this.o.glow.item, ...this.o.places[i] }, cx, cy); if (Math.abs(q[0]) < this.o.glow.item.w / 2 && Math.abs(q[1]) < this.o.glow.item.d / 2) return { k: 'place', i }; }
    let W = -1, wd = 1e9; ws.forEach(w => { const p = nearest(onWall(w, 0, -T / 2), onWall(w, w.len, -T / 2), cx, cy), d = dist(p, [cx, cy]) * s; if (d < wd) { wd = d; W = w.i; } });
    if (m === 'door' || m === 'window' || m === 'balcony' || m === 'opening') return { k: 'spot' }; for (const q of this.tapes || []) if (dist(nearest(q.a, q.b, x, y), [x, y]) < 24) return { k: 'dim', i: q.wall }; if (m === 'size' && wd < 30) return { k: 'wall', i: W }; /* on the result page every wall answers, not only the two with a tape */ if (this.o.quiet && wd < 30) return { k: 'dim', i: W }; return { k: 'floor' };
  }

  down(e) {
    if (e.pointerType === 'mouse') { if (e.button) return; this.cv.focus({ preventScroll: true }); } const [x, y] = this.spot(e); try { this.cv.setPointerCapture(e.pointerId); } catch { } this.P.set(e.pointerId, { x, y }); if (this.from) { this.glide(1e12); }
    if (this.P.size === 1) { this.g = { id: e.pointerId, hit: this.hit(x, y, e.pointerType !== 'mouse'), x0: x, y0: y, x, y, touch: e.pointerType === 'touch', t: now(), live: false }; if (this.g.hit.k === 'spot') this.ghost(x, y); else if (this.g.hit.k === 'item') { this.press = this.g.hit.id; this.ask(); } }
    else if (this.P.size === 2 && this.g) { const [a, b] = [...this.P.values()], g = this.g, an = Math.atan2(b.y - a.y, b.x - a.x), item = g.hit.k === 'item' && this.o.room.items.find(i => i.id === g.hit.id);
      if (item && this.o.mode === 'room' && !item.lock) { if (!g.live) this.begin(); g.turn = { an, r: item.r, x: item.x, y: item.y }; } else { if (g.live) this.finish(); this.preview = null; this.g = { pinch: { d: Math.hypot(b.x - a.x, b.y - a.y), k: this.z.k, zx: this.z.x, zy: this.z.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }, hit: { k: 'none' }, live: true, hold: false }; } }
  }
  move(e) {
    const p = this.P.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && this.v) { const [x, y] = this.spot(e), h = this.hit(x, y); this.cv.style.cursor = h.k === 'item' || h.k === 'open' ? 'grab' : h.k === 'wall' ? (Math.abs(walls(this.o.room.poly)[h.i].n[0]) > 0.7 ? 'ew-resize' : 'ns-resize') : h.k === 'gap' || h.k === 'place' || h.k === 'spot' || h.k === 'dim' ? 'pointer' : ''; } return; }
    [p.x, p.y] = this.spot(e); this.moved = true; this.ask();
  }
  /* once per picture, with the newest finger places */
  follow() {
    if (!this.moved || !this.g) return; this.moved = false; const g = this.g, F = [...this.P.values()];
    if (g.pinch) { if (F.length < 2) return; const [a, b] = F, q = g.pinch, k = clamp(q.k * Math.hypot(b.x - a.x, b.y - a.y) / q.d, 1, 6), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, f = k / q.k; this.z.k = k; this.z.x = mx - this.W / 2 - (q.mx - this.W / 2 - q.zx) * f; this.z.y = my - this.H / 2 - (q.my - this.H / 2 - q.zy) * f; this.goal = this.v = this.fitted(bounds(this.o.room.poly)); if (this.on.zoom) this.on.zoom(k > 1.02); return; }
    if (g.turn && F.length > 1) { const it = this.o.room.items.find(i => i.id === g.hit.id), [a, b] = F, raw = turn(g.turn.r + (Math.atan2(b.y - a.y, b.x - a.x) - g.turn.an) / DEG), q = Math.round(raw / 90) * 90, r = turn(Math.abs(raw - q) < 9 ? q : Math.round(raw / 5) * 5); if (r !== it.r) { if (r % 90 === 0) buzz(8); it.r = r; it.x = g.turn.x; it.y = g.turn.y; pushIn(this.o.room, it); this.after(it); } return; }
    const p = this.P.get(g.id); if (!p) return; g.x = p.x; g.y = p.y; if (!g.live) { if (Math.hypot(g.x - g.x0, g.y - g.y0) < START && g.hit.k !== 'spot') return; if (!this.begin()) return; } const dx = (g.x - g.x0) / this.v.s, dy = (g.y - g.y0) / this.v.s, R = this.o.room;
    if (g.hit.k === 'item') {
      const it = R.items.find(i => i.id === g.hit.id); if (!it) return; const up = g.lift ? g.lift * clamp((now() - g.t1) / 140, 0, 1) / this.v.s : 0; if (up && now() - g.t1 < 150) this.moved = true; const b = bounds(R.poly), n = snap(R, it.id, clamp(g.ox + dx, b[0], b[2]), clamp(g.oy + dy - up, b[1], b[3]), Math.min(12, 12 / this.v.s)), key = n.to.join(); if (key !== g.to && n.to.length && key.length > (g.to || '').length) buzz(6); g.to = key; it.x = n.x; it.y = n.y; it.r = n.r; this.after(it);
    } else if (g.hit.k === 'wall') { const w = g.w; this.on.pull(pushWall(g.poly, w.i, Math.round(dx * w.n[0] + dy * w.n[1])), w.i); }
    else if (g.hit.k === 'open') { const [x, y] = this.cm(g.x, g.y), was = R.openings.find(o => o.id === g.hit.id), r = moveOpening(g.room, g.hit.id, x, y), o = r.openings.find(q => q.id === g.hit.id); if (o && was && o.wall !== was.wall) buzz(8); this.on.slide(r); }
    else if (g.hit.k === 'spot') this.ghost(g.x, g.y);
    else if (g.hit.k === 'floor' || g.hit.k === 'place' || g.hit.k === 'dim') { if (this.z.k > 1) { this.z.x = g.zx + g.x - g.x0; this.z.y = g.zy + g.y - g.y0; this.goal = this.v = this.fitted(bounds(R.poly)); } }
  }
  begin() {
    const g = this.g, h = g.hit, R = this.o.room; if (h.k === 'item') { const it = R.items.find(i => i.id === h.id); if (!it) return false; if (it.lock) { this.on.locked(it.id); g.hit = { k: 'none' }; return false; } this.on.grab(it.id); g.ox = it.x; g.oy = it.y; const half = Math.min(it.w, it.d) * this.v.s / 2; g.lift = g.touch && half < 30 ? 58 - half : 0; g.t1 = now(); this.touched = it.id; g.hold = true; }
    else if (h.k === 'wall') { this.on.grab(null); g.w = walls(R.poly)[h.i]; g.poly = R.poly.map(p => p.slice()); g.hold = true; } else if (h.k === 'open') { if (this.o.mode === 'room' && this.o.open !== h.id) { g.hit = { k: 'floor' }; g.zx = this.z.x; g.zy = this.z.y; g.live = true; return true; } this.on.grab(null); g.room = JSON.parse(JSON.stringify(R)); g.hold = true; } else if (h.k === 'none') return false; g.zx = this.z.x; g.zy = this.z.y; g.live = true; buzz(4); return true;
  }
  after(it) { this.touched = it.id; const b = blocked(this.o.room, it); this.o.hot = new Set(b.length ? [it.id, ...b.map(q => q.door || q.with)] : []); this.on.live(it, b); }
  up(e) {
    if (!this.P.has(e.pointerId)) return; const g = this.g, p = this.P.get(e.pointerId); [p.x, p.y] = this.spot(e); this.moved = true; this.follow(); this.P.delete(e.pointerId); this.press = null; if (!g) return;
    if (g.pinch) { if (!this.P.size) this.g = null; else { const [id, q] = [...this.P][0]; this.g = { id, hit: { k: 'floor' }, x0: q.x, y0: q.y, x: q.x, y: q.y, zx: this.z.x, zy: this.z.y, live: true, t: 0 }; } this.ask(); return; }
    if (g.turn && this.P.size) { g.turn = null; const it = this.o.room.items.find(i => i.id === g.hit.id), [id, q] = [...this.P][0]; g.id = id; g.x0 = q.x; g.y0 = q.y; g.ox = it.x; g.oy = it.y; g.lift = 0; return; } if (this.P.size) return;
    if (g.hit.k === 'spot') { const [x, y] = this.cm(p.x, p.y); this.preview = null; this.g = null; this.on.spot(x, y); this.ask(); return; } if (g.live) { this.finish(); return; } this.g = null; const h = g.hit, box = document.activeElement; this.ask(); if (box && box.tagName === 'INPUT') box.blur();
    if (h.k === 'item') { this.on.pick(h.id); this.touched = h.id; } else if (h.k === 'open') this.on.open(h.id); else if (h.k === 'place') this.on.place(h.i); else if (h.k === 'gap') this.on.gap(h.side); else if (h.k === 'dim' || h.k === 'wall') this.on.wall(h.i); else if (h.k === 'floor') this.on.pick(null);
  }
  finish() { const g = this.g; this.g = null; this.preview = null; this.speed.length = 0; if (g && ['item', 'wall', 'open'].includes(g.hit.k)) { this.on.drop(g.hit); if (g.hit.k === 'wall') this.aim(); } this.ask(); }
  cancel(e) { if (!this.P.has(e.pointerId)) return; this.P.delete(e.pointerId); this.press = null; if (this.g && this.g.live) this.finish(); this.g = null; this.preview = null; this.ask(); }
  wheel(e) { e.preventDefault(); const [x, y] = this.spot(e), k = clamp(this.z.k * Math.exp(-e.deltaY * 0.0015), 1, 6), f = k / this.z.k; this.z.x = x - this.W / 2 - (x - this.W / 2 - this.z.x) * f; this.z.y = y - this.H / 2 - (y - this.H / 2 - this.z.y) * f; this.z.k = k; this.goal = this.v = this.fitted(bounds(this.o.room.poly)); if (this.on.zoom) this.on.zoom(k > 1.02); this.ask(); }
  whole() { this.z = { k: 1, x: 0, y: 0 }; this.aim(); if (this.on.zoom) this.on.zoom(false); this.ask(); }
  ghost(x, y) { const [a, b] = this.cm(x, y), r = addOpening(this.o.room, this.o.mode, a, b), o = r.openings[r.openings.length - 1]; if (o && this.preview && (o.wall !== this.preview.wall)) buzz(8); this.preview = o; this.ask(); }

  /* the green: every spot of floor the piece can cover, from the engine's map of places for its centre */
  stain(map, item) {
    if (!map) return { cv: null }; const g = map.g, P = [0, 1, 2, 3].map(k => parts({ ...item, x: 0, y: 0, r: k * 90 }).map(q => { const odd = Math.round(q.r / 90) % 2; return [q.x, q.y, (odd ? q.d : q.w) / 2, (odd ? q.w : q.d) / 2]; })), pad = Math.ceil(Math.hypot(item.w, item.d) / 2 / g) + 2, C = map.cols + 2 * pad + 1, H = map.rows + 2 * pad + 1, D = new Int32Array(C * H), off = map.centre === false ? 0 : 0.5;
    for (let k = 0; k < 4; k++) for (const [qx, qy, hw, hh] of P[k]) { const a = Math.round(off + (qx - hw) / g) + pad, b = Math.round(off + (qx + hw) / g) + pad, c = Math.round(off + (qy - hh) / g) + pad, d = Math.round(off + (qy + hh) / g) + pad; for (let j = 0, n = 0; j < map.rows; j++) for (let i = 0; i < map.cols; i++, n++) if (map.cells[n] >> k & 1) { D[(j + c) * C + i + a]++; D[(j + c) * C + i + b]--; D[(j + d) * C + i + a]--; D[(j + d) * C + i + b]++; } }
    const cv = sheet(); cv.width = C; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(C, H); let any = false; for (let j = 0, n = 0; j < H; j++) { let row = 0; for (let i = 0; i < C; i++, n++) { row += D[n]; const v = row + (j ? D[n - C] : 0); D[n] = v; if (v > 0) { any = true; im.data[n * 4] = 40; im.data[n * 4 + 1] = 200; im.data[n * 4 + 2] = 110; im.data[n * 4 + 3] = 255; } } } x.putImageData(im, 0, 0);
    return { cv: any ? cv : null, x0: map.x0 - pad * g, y0: map.y0 - pad * g, w: C * g, h: H * g };
  }
  /* send the little person along the way the engine found */
  walk(w) {
    if (!w || !w.path || w.path.length < 2) { this.w = null; this.ask(); return; } let p = w.path.map(q => q.slice()); for (let k = 0; k < 3; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; if (p.length > 600) break; }
    const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + dist(p[i - 1], p[i])); let stop = 0, m = 1e9; p.forEach((q, i) => { const d = w.at ? dist(q, w.at) : 1e9; if (d < m) { m = d; stop = L[i]; } }); const all = L[L.length - 1], wait = w.at ? Math.max(0, stop - 44) : all; this.w = { p, L, len: w.at && all - stop < 44 ? wait + 0.01 : all, stop: wait, cm: w.cm, t: now() + (this.calm ? 0 : 450) }; this.ask();
  }
  stride(n) { // place of the person now
    const w = this.w, V = 165, tight = w.cm < 75, wait = tight ? 1500 : 500; let el = (n - w.t) / 1000 * V, side = 0, s, rest = false; if (this.calm) { s = w.stop; rest = true; } else if (el < w.stop) s = Math.max(0, el); else { const over = (el - w.stop) / V * 1000; if (over < wait) { s = w.stop; if (tight) side = Math.min(1, over / 260); w.said = true; } else { s = w.stop + (over - wait) / 1000 * V; if (tight) side = clamp(1 - (s - w.stop) / 46, 0, 1); if (s >= w.len) { s = w.len; rest = true; } } }
    let i = 1; while (i < w.L.length - 1 && w.L[i] < s) i++; const k = clamp((s - w.L[i - 1]) / (w.L[i] - w.L[i - 1] || 1), 0, 1), a = w.p[i - 1], b = w.p[i], far = w.p[Math.min(w.p.length - 1, i + 4)], back = w.p[Math.max(0, i - 3)]; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, face: Math.atan2(far[1] - back[1], far[0] - back[0]), step: s / 11, side, s, rest };
  }

  ask() { if (this.raf) return; this.raf = requestAnimationFrame(n => { this.raf = 0; try { this.follow(); this.frame(now()); } catch (e) { this.on.trouble(e); } }); }
  layer(cv, f) { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); f(c); }
  room(c) { c.translate(this.v.x, this.v.y); c.scale(this.v.s, this.v.s); }
  frame(n) {
    const o = this.o, r = o.room, c = this.c; if (!r || !this.W) return; const t0 = now(); this.glide(n); const s = this.v.s, dpr = this.dpr, pal = tint(palette(r.style || 'shutter', o.dark), r), ws = walls(this.poly), g = this.g, mov = g && g.live && g.hit.k === 'item' ? g.hit.id : this.press && !this.from ? this.press : null, vk = [s, this.v.x, this.v.y, o.dark, dpr, pal.paint].join(), size = o.mode === 'size', place = ['door', 'window', 'balcony', 'opening'].includes(o.mode), opn = place ? clamp((n - (this.t.open || 0)) / 420, 0, 1) : 1;
    const kA = vk + JSON.stringify([this.poly, r.openings, r.floor, r.style, r.guess, o.hotDoor && [...o.hot], o.mode, this.preview ? 1 : 0, opn]), hotDoors = o.hot;
    if (kA !== this.kA || this.hd !== hotDoors) { this.kA = kA; this.hd = hotDoors; this.layer(this.A, c => { this.room(c); shell(c, this.poly, s, dpr, pal); floor(c, this.poly, r.floor || 'oak', s, pal); paint(c, this.poly, s, dpr, pal); for (const q of r.openings) if (ws[q.wall]) { const door = q.kind === 'door' || q.kind === 'opening', guess = r.guess && (door ? r.guess.door : r.guess.window), swap = this.preview && (door === (o.mode === 'door' || o.mode === 'opening')) && guess; opening(c, ws[q.wall], q, s, pal, { floor: r.floor || 'oak', hot: hotDoors.has(q.id), alpha: swap ? 0.0001 : guess && (place || size) ? 0.5 : 1, open: q.id === this.fresh ? ease(opn) : 1 }); } }); }
    const G = this.guests(n), I = order(G ? G.done : r.items), kB = vk + mov + I.map(i => { const p = this.pose.get(i.id) || i; return i.id === mov ? '' : [i.kind, p.x, p.y, p.r, i.w, i.d, i.h, i.seats, i.flip, i.lock, i.round, i.inch].join(); }).join('|') + r.style;
    if (kB !== this.kB) { this.kB = kB; this.layer(this.B, c => { this.room(c); for (const i of I) if (i.id !== mov) this.item(c, { ...i, ...this.pose.get(i.id) }, s, pal, 0); }); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.drawImage(this.A, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.preview) { c.save(); this.room(c); opening(c, ws[this.preview.wall], this.preview, s, pal, { floor: r.floor || 'oak' }); c.restore(); }
    if (place) this.cue(c, ws, n, pal);
    const chosen = r.items.find(i => i.id === o.sel); if (this.glow && this.glow.cv && o.mode === 'room' && chosen) this.green(c, n, pal);
    c.setTransform(1, 0, 0, 1, 0, 0); if (G) c.globalAlpha = G.alpha; c.drawImage(this.B, 0, 0); c.globalAlpha = 1; c.setTransform(dpr, 0, 0, dpr, 0, 0); if (G && G.next) { const i = G.next, k = 0.55 + 0.45 * G.k; c.save(); this.room(c); c.translate(i.x, i.y); c.scale(k, k); c.translate(-i.x, -i.y); this.item(c, i, s, pal, 1 - G.k); c.restore(); }
    if (mov) { const i = r.items.find(q => q.id === mov); if (i) { c.save(); this.room(c); this.item(c, { ...i, ...this.pose.get(i.id) }, s, pal, g && g.live ? 1 : 0.4); c.restore(); } }
    if (o.mode === 'room') this.marks(c, chosen, pal, n, mov); this.dims(c, ws, n, s, size);
    if ((o.mode === 'room' || o.ready) && this.w && !mov && !o.quiet) this.stroll(c, n, pal); else if (size && !o.ready && !(g && g.live)) this.greet(c, n, pal);
    if (chosen && (mov || this.touched === chosen.id) && o.mode === 'room') this.around(c, chosen, g); else this.labels = [];
    if (g && g.live && g.hit.k === 'item') this.pace(now() - t0);
  }
  /* the example furniture comes in one piece after the other, follows the walls, and leaves together */
  guests(n) {
    const left = n - (this.t.gone || -1e9), stay = this.o.guest; if (!stay && !(this.party && left < 240 && !this.calm)) { this.party = null; return null; } if (!stay) { this.ask(); return { done: this.party, alpha: 1 - left / 240 }; }
    const L = example(this.o.room, this.poly), el = (n - this.born - 350) / 130, m = this.calm ? L.length : clamp(Math.floor(el), 0, L.length); this.party = L; if (m >= L.length) return { done: L, alpha: 1 }; this.ask(); return { done: L.slice(0, m), alpha: 1, next: el > 0 ? L[m] : null, k: ease(clamp(el - m, 0, 1)) };
  }
  item(c, i, s, pal, lift) { placed(c, i, () => { shadow(c, i, s, this.dpr, pal, lift); piece(c, tuck(this.o.room, i), s, pal); if (i.lock && !(KINDS[i.kind] || {}).fixed) { const k = 1 / s; c.save(); c.rotate(-i.r * DEG); c.beginPath(); c.arc(0, 0, 11 * k, 0, 7); c.fillStyle = '#17332F'; c.fill(); c.fillStyle = '#FFFFFF'; c.fillRect(-5 * k, -1.5 * k, 10 * k, 7 * k); c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.8 * k; c.beginPath(); c.arc(0, -1.5 * k, 3.2 * k, Math.PI, 0); c.stroke(); c.restore(); } }); }
  green(c, n, pal) {
    const g = this.glow, k = this.calm ? 1 : clamp((n - (this.t.glow || 0) - 120) / 750, 0, 1), i = this.o.glow.item; if (k <= 0) { this.ask(); return; } c.save(); this.room(c); c.beginPath(); trace(c, this.poly); c.clip(); if (k < 1) { const R = Math.hypot(this.W, this.H) / this.v.s * ease(k); c.beginPath(); c.arc(i.x, i.y, R, 0, 7); c.clip(); this.ask(); }
    c.globalAlpha = this.o.dark ? 0.26 : 0.3; c.imageSmoothingEnabled = true; c.drawImage(g.cv, g.x0, g.y0, g.w, g.h); c.globalAlpha = 1;
    for (const p of this.o.places) { const q = { ...i, ...p }; placed(c, q, () => { outline(c, q, -1.5 / this.v.s); c.globalAlpha = 0.5; c.fillStyle = this.o.dark ? 'rgba(63,224,138,.25)' : 'rgba(255,255,255,.55)'; c.fill(); c.globalAlpha = 0.95; c.setLineDash([6 / this.v.s, 5 / this.v.s]); c.lineWidth = 1.8 / this.v.s; c.strokeStyle = this.o.dark ? '#3FE08A' : '#0E8A48'; c.stroke(); c.setLineDash([]); }); } c.restore();
  }
  marks(c, chosen, pal, n, mov) {
    c.save(); this.room(c); const u = 1 / this.v.s; for (const i of this.o.room.items) { const hot = this.o.hot.has(i.id), sel = chosen === i; if (!hot && !sel) continue; const q = { ...i, ...this.pose.get(i.id) }; placed(c, q, () => { outline(c, q, 3.5 * u); c.lineWidth = 6 * u; c.strokeStyle = this.o.dark ? 'rgba(12,24,22,.75)' : 'rgba(255,255,255,.9)'; c.stroke(); c.lineWidth = 2.6 * u; c.strokeStyle = hot ? pal.red : pal.ink; c.stroke(); if (hot) { c.globalAlpha = 0.14; c.fillStyle = pal.red; c.fill(); c.globalAlpha = 1; } }); } c.restore();
  }
  /* tapes along the walls; on the first screen they end in the case you can hold and pull */
  dims(c, ws, n, s, size) {
    this.tapes = []; this.cases = []; if (!this.o.dim) return; const rect = ws.length === 4, th = size ? 26 : 16, off = T * s + 5 + th / 2, grow = this.calm ? 1 : ease(clamp((n - this.born - 60) / 700, 0, 1)); if (grow < 1) this.ask(); const pull = this.g && this.g.live && this.g.hit.k === 'wall' ? this.g.hit.i : -1, hint = size && !this.calm && !this.used ? Math.max(0, Math.sin(clamp((n - this.born - 1300) / 900, 0, 1) * Math.PI * 2)) * 5 : 0; if (size && !this.used && n - this.born < 2400) this.ask();
    for (const w of wallTapes(this.poly, p => this.px(p), off, th)) { const { a, b } = w, L = dist(a, b), fs = size ? 21 : 13, held = rect && (w.i === 0 ? pull === 1 || pull === 3 : pull === 0 || pull === 2);
      tape(c, a, b, grow > 0.8 ? (this.o.vague && this.o.vague(w.i) ? '~' : '') + metres(w.len) + (size || L > 90 ? ' ' + t('m') : '') : '', { thick: th, size: fs, px: s, dpr: this.dpr, grow, stop: !size || !rect }); this.tapes.push({ wall: w.i, a, b });
      if (size && rect) { const v = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], S = 34, p = [a[0] + v[0] * (L * grow + hint), a[1] + v[1] * (L * grow + hint)]; tapeCase(c, p[0], p[1], Math.atan2(v[1], v[0]), S, held, this.dpr); this.cases.push({ wall: w.i === 0 ? 1 : 2, x: p[0] + v[0] * S / 2, y: p[1] + v[1] * S / 2 }); } }
  }
  cue(c, ws, n, pal) { const u = 1; c.save(); c.lineCap = 'round'; c.strokeStyle = this.o.dark ? '#17332F' : '#FFFFFF'; c.lineWidth = 2.4 * u; c.setLineDash([1, 9]); c.lineDashOffset = this.calm ? 0 : -(n / 45) % 10; c.globalAlpha = 0.85; const R = this.o.room; for (const w of ws) { let at = 0; const free = R.openings.filter(o => o.wall === w.i).sort((a, b) => a.at - b.at); for (const o of [...free, { at: w.len, w: 0 }]) { if (o.at - at > 16) { const a = this.px(onWall(w, at + 7, -T / 2)), b = this.px(onWall(w, o.at - 7, -T / 2)); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } at = o.at + o.w; } } c.restore(); if (!this.calm) this.ask(); }
  /* four live distances around the chosen piece */
  around(c, it, g) {
    const G = gaps(this.o.room, it.id); this.labels = []; if (!G) return; const f = g && g.live && g.touch && g.hit.k === 'item' ? [g.x, g.y] : null; for (const k of ['n', 'e', 's', 'w']) { const q = G[k]; if (!q || q.cm < 1) continue; const a = this.px(q.a), b = this.px(q.b), txt = mark(q.cm), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], under = f && dist(mid, f) < 44; const R = tape(c, a, b, under ? '' : txt, { thick: 18, size: 16, px: this.v.s, dpr: this.dpr, stop: true, away: k === 'e' || k === 's' ? -1 : 1 }); if (under) { const y = Math.max(16, f[1] - 74), x = clamp(f[0], 30, this.W - 30); tape(c, [x - 24, y], [x + 24, y], txt, { thick: 24, size: 20, px: 0.5, dpr: this.dpr, stop: true }); } else if (R) this.labels.push({ ...R, side: k, cm: q.cm }); }
  }
  stroll(c, n, pal) {
    const p = this.stride(n), w = this.w, s = this.v.s; c.save(); this.room(c); c.fillStyle = pal.ink; for (let d = 16, k = 0; d < p.s - 14; d += 27, k++) { const i = w.L.findIndex(v => v >= d); if (i < 1) continue; const a = w.p[i - 1], b = w.p[i], an = Math.atan2(b[1] - a[1], b[0] - a[0]), e = k % 2 ? 6 : -6; c.globalAlpha = 0.17; c.beginPath(); c.ellipse(a[0] - Math.sin(an) * e, a[1] + Math.cos(an) * e, 7.5, 3.2, an, 0, 7); c.fill(); } c.restore();
    c.save(); this.room(c); person(c, p.x, p.y, p.face, p.rest ? 0 : p.step, p.side, s, this.dpr, pal); c.restore(); if (!p.rest) this.ask();
    const said = this.o.pass && this.o.pass.ab.map(q => this.px(q)), near = said && this.labels.some(l => dist([l.x, l.y], [(said[0][0] + said[1][0]) / 2, (said[0][1] + said[1][1]) / 2]) < 52 || Math.abs(l.cm - this.o.pass.cm) < 2); // never two tapes on top of each other
    if (said && !near && (w.said || p.rest || this.calm)) { const [a, b] = this.o.pass.ab, cm = this.o.pass.cm; tape(c, this.px(a), this.px(b), this.o.pass.say || mark(cm + 0.05, Math.floor), { thick: 20, size: 18, px: s, dpr: this.dpr, stop: true, plate: cm < 60 ? '#C9301A' : cm < 75 ? '#B25C00' : null }); }
  }
  /* first screen: the person stands in the middle, so that the size means something */
  greet(c, n, pal) {
    const b = bounds(this.poly), g = this.o.guest && b[2] - b[0] >= 300 && b[3] - b[1] >= 290, k = this.calm ? 1 : clamp((n - this.born - (g ? 1300 : 300)) / 900, 0, 1), x = g ? b[2] - 128 : (b[0] + b[2]) / 2, y = g ? b[3] - 118 : (b[1] + b[3]) / 2, x0 = g ? b[2] - 46 : x, y0 = b[3] - (g ? 24 : 40), e = ease(k); if (k <= 0) { this.ask(); return; } if (this.o.guest && !g) return;
    c.save(); this.room(c); person(c, x0 + (x - x0) * e, y0 + (y - y0) * e, k < 1 ? Math.atan2(y - y0, x - x0) : g ? -Math.PI * 0.62 : Math.PI / 2, k < 1 ? e * 11 : 0, 0, this.v.s, this.dpr, pal, Math.min(1, k * 3)); c.restore(); if (k < 1) this.ask();
  }
  /* a slow phone gets a less sharp picture instead of a jerky one */
  pace(ms) { const q = this.speed; q.push(ms); if (q.length < 14) return; const m = q.slice().sort((a, b) => a - b)[7]; q.length = 0; if (m > 13 && this.top > 1.4) { this.top = Math.max(1.4, Math.min(this.top, this.dpr) * 0.75); this.fit(); } }
}

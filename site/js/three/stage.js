/* The 3D view on screen: camera, fingers, motion. Draws only when something changed; then a short, quiet refining, then nothing.
   With hands (hands.js, they put themselves into stage.hands) things can also be moved in it; the hands are asked first, what they do not want turns the view. */
import { Painter } from './gl.js';
import { drawFlat } from './flat.js';
import { Real } from './real.js';
import { Ways, BODY, ADULT } from './walk.js';
import { away, crossing, spin, clean, bounds, walls, onWall, toWorld, inside, free, pick, rayFrom, persp, look, mul, sub, dot, cross, clamp, lerp, ease, dist, FLAT, el } from './base.js';

const FOV = 0.5, PASSES = 48, TAU = Math.PI * 2;
export class Stage {
  constructor(box, room, o = {}) {
    this.box = box; this.o = o; this.calm = !!o.calm; this.room = clean(room); this.cv = el('canvas', 'x3-cv'); Object.assign(this.cv.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none', outlineOffset: '-3px' });
    this.p = new Painter(this.cv); this.cv.tabIndex = 0; this.cv.setAttribute('role', 'application'); box.append(this.cv);
    this.cam = { yaw: -0.52, pitch: 0.74, zoom: 1, pan: [0, 0] }; if (box.clientHeight > box.clientWidth * 1.25) this.cam.pitch = 0.92; this.to = { ...this.cam, pan: [0, 0] }; this.in = 0; this.inTo = 0; this.tall = ADULT; this.me = { x: 0, y: 0, yaw: 0, pitch: -0.14, fov: 1.15, h: ADULT }; this.pose = new Map(); this.cut = []; this.q = 1; this.hot = null; this.drawn = 0; this.alive = true; this.loop = this.loop.bind(this); this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.hands = null;
    this.place(this.room.items, 0); this.p.setRoom(this.room); this.p.setItems(this.room.items, this.pose); this.walls();
    const cv = this.cv; this.off = []; const on = (t, n, f, x) => { t.addEventListener(n, f, x); this.off.push(() => t.removeEventListener(n, f, x)); }; this.fingers(on);
    on(cv, 'webglcontextlost', e => { e.preventDefault(); this.lost = true; cancelAnimationFrame(this.raf); this.raf = 0; this.plan(true); });
    on(cv, 'webglcontextrestored', () => { try { this.p.build(); if (this.real) { try { this.real.build(); } catch (x) { this.asIs(null); } } this.p.setItems(this.room.items, this.pose); this.lost = false; this.plan(false); this.touch(); } catch (e) { /* the drawn plan stays */ } });
    on(document, 'visibilitychange', () => { if (!document.hidden) this.touch(); }); this.ro = new ResizeObserver(() => { if (this.lost) this.plan(true); this.touch(); }); this.ro.observe(box); this.touch();
  }
  /* the plan from above while the 3D picture is gone */
  plan(on) { if (!on) { if (this.fl) { this.fl.remove(); this.fl = null; } return; } const W = this.box.clientWidth, H = this.box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!this.fl) { this.fl = el('canvas', 'x3-flat'); Object.assign(this.fl.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none' }); this.box.append(this.fl); } this.fl.width = W * d; this.fl.height = H * d; const c = this.fl.getContext('2d'); c.scale(d, d); c.fillStyle = this.o.screen || this.o.paper || '#F4EEE2'; c.fillRect(0, 0, W, H); drawFlat(c, this.room, { x: 8, y: 8, w: W - 16, h: H - 16, pose: this.pose, hot: this.hot }); }

  /* the room as the photo shows it (js/real.js); null: the drawing again. False when the phone cannot show it: then the drawing stays */
  asIs(R) {
    if (this.real) { this.real.end(); this.real = null; delete this.p.draw; } if (R && !this.lost) { try { const q = new Real(this.p, R); if (!q.suits(this.room)) q.end(); else { this.real = q; this.p.draw = o => q.draw(o); if (R.from && !this.faced) { this.faced = true; this.to.yaw = this.cam.yaw + ((R.from.turn - this.cam.yaw + 3 * Math.PI) % TAU + TAU) % TAU - Math.PI; } } } catch (e) { this.real = null; } } this.p.stale = true; this.touch(); return !!this.real === !!R;
  }

  /* ---- the room and its pieces ---- */
  /* quick: something is in the hand. Then nothing glides, the picture keeps its frame, and only what changed is made again; a call without it must follow at the end */
  update(room, quick) {
    const was = this.room, r = this.room = clean(room), J = JSON.stringify, same = J([was.poly, was.h]) === J([r.poly, r.h]), bare = L => J(L.map(i => ({ ...i, x: 0, y: 0, r: 0, lock: 0 }))); this.ways = null; if (this.hands && r.poly.length !== was.poly.length) this.hands.wall = -1;
    if (quick && was.id === r.id && was.poly.length === r.poly.length && bare(was.items) === bare(r.items)) { for (const it of r.items) { const p = this.pose.get(it.id); if (p.go) { Object.assign(p, p.go.t); p.go = null; } if (p.x !== it.x || p.y !== it.y || p.r !== it.r) this.p.stale = true; p.x = it.x; p.y = it.y; p.to = it.r; } if (!same || J(was.openings) !== J(r.openings)) { this.p.setRoom(r, false, true); this.p.stale = true; this.ws = walls(r.poly); } this.rough = true; if (this.lost) this.plan(true); this.touch(); return; }
    const home = was.id === r.id && was.poly.length === r.poly.length; this.place(r.items, (same || this.rough) && !this.calm ? 420 : 0); this.p.setRoom(r); this.p.setItems(r.items, this.pose); if (!same || this.rough) this.walls(home); this.rough = false; if (this.hot && !r.items.some(i => i.id === this.hot)) this.hot = null; if (this.lost) this.plan(true); this.touch(); }
  place(items, ms) { const now = performance.now(), old = this.pose; this.pose = new Map(); for (const it of items) { const a = old.get(it.id), t = { x: it.x, y: it.y, r: it.r, k: 1, lift: 0 }; if (ms && !(a && dist([a.x, a.y], [t.x, t.y]) < 0.4 && Math.abs(spin(it.kind, a.r, t.r)) < 0.4 && a.k === 1)) { const f = a || { ...t, k: 0 }; this.pose.set(it.id, { ...f, lift: 0, go: { f: { ...f }, t, turn: spin(it.kind, f.r, t.r), t0: now, ms } }); } else this.pose.set(it.id, t); } }
  /* the pieces part of the way from this room to another one: t = 0 here, 1 there. For the before/after slider. */
  mix(room, t) { const b = clean(room), items = this.room.items.slice(), P = new Map(); for (const it of this.room.items) { const o = b.items.find(i => i.id === it.id); P.set(it.id, o ? { x: lerp(it.x, o.x, t), y: lerp(it.y, o.y, t), r: it.r + spin(it.kind, it.r, o.r) * t, k: 1, lift: 0 } : { x: it.x, y: it.y, r: it.r, k: 1 - t, lift: 0 }); } for (const o of b.items) if (!P.has(o.id)) { items.push(o); P.set(o.id, { x: o.x, y: o.y, r: o.r, k: t, lift: 0 }); } this.pose = P; this.p.setItems(items, P); this.touch(); }
  walls(keep) { this.far = bounds(this.room.poly); this.ws = walls(this.room.poly); if (!keep || this.cut.length !== this.ws.length) this.cut = this.ws.map(() => NaN); if (!keep || this.calm || !this.fr) this.fr = this.far; this.centre(); }
  centre() { const b = this.fr; this.mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; } // fr = the part of the plan that is framed; it glides to far, where the walls are now
  choose(id) { this.hot = id || null; this.touch(); }

  /* ---- where we look from ---- */
  fit(W, H, yaw, pitch) { // distance that shows the whole room
    const b = this.fr || bounds(this.room.poly), th = Math.tan(FOV / 2) * W / H * (W - this.pad.l - this.pad.r) / W, tv = Math.tan(FOV / 2) * (H - this.pad.t - this.pad.b) / H, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), z = [cp * sy, sp, cp * cy], x = [cy, 0, -sy], y = cross(z, x), t = [this.mid[0], 60, this.mid[1]]; let D = 100; const m = 44;
    for (const X of [b[0] - m, b[2] + m]) for (const Z of [b[1] - m, b[3] + m]) for (const Y of [-9, this.room.h + 4]) { if (Y > 0 && (X - t[0]) * z[0] + (Z - t[2]) * z[2] >= 0) continue; const p = sub([X, Y, Z], t); D = Math.max(D, dot(p, z) + Math.abs(dot(p, x)) / th, dot(p, z) + Math.abs(dot(p, y)) / tv); } return D;
  }
  look(W, H, c = this.cam) {
    const cp = Math.cos(c.pitch), D = this.fit(W, H, c.yaw, c.pitch) * c.zoom, t = [this.mid[0] + c.pan[0], 60, this.mid[1] + c.pan[1]], z = [cp * Math.sin(c.yaw), Math.sin(c.pitch), cp * Math.cos(c.yaw)]; let eye = t.map((v, i) => v + z[i] * D), dir = z.map(v => -v), fov = FOV; const u = this.in;
    if (u > 0) { const m = this.me, e = [m.x, m.h, m.y], d = [Math.sin(m.yaw) * Math.cos(m.pitch), Math.sin(m.pitch), -Math.cos(m.yaw) * Math.cos(m.pitch)], q = ease(u); eye = eye.map((v, i) => lerp(v, e[i], q)); dir = dir.map((v, i) => lerp(v, d[i], q)); fov = lerp(FOV, W > H ? m.fov * 0.82 : m.fov, q); }
    const P = persp(fov, W / H, u > 0 ? 9 : Math.max(6, D * 0.2), u > 0 ? 5000 : D * 3 + 1500); if (!u) { P[8] = c.shift ? -c.shift[0] : -(this.pad.l - this.pad.r) / W; P[9] = c.shift ? -c.shift[1] : (this.pad.t - this.pad.b) / H; } return { M: mul(P, look(eye, eye.map((v, i) => v + dir[i]))), eye };
  }
  view(W, H, plain) { const v = this.look(W, H); return { ...v, ...(this.hands && !plain ? this.hands.look() : null), cut: this.in > 0.5 ? this.ws.map(() => 1) : this.cut, roof: this.in > 0.6, deep: ease(this.in), hot: this.hot, tapes: this.tapes(plain), wipe: this.p.was ? this.wipe : undefined }; }
  tapes(plain) {
    const L = [], own = this.hands && !plain ? this.hands.tapes() : null; if (this.in < 0.02) this.ws.forEach((w, i) => { const a = 1 - (this.cut[i] || 0); if (a > 0.05 && w.len > 50) L.push({ a: onWall(w, 0, -31), b: onWall(w, w.len, -31), cm: w.len, text: this.o.tape ? this.o.tape(w.len) : '', wide: 21, y: -8, alpha: a }); }); if (own) { L.push(...own.L); if (own.only) return L; }
    const it = this.hot && this.room.items.find(i => i.id === this.hot), p = it && this.pose.get(it.id); if (p) { const q = { ...it, ...p, r: p.r }, g = 13, e = this.in > 0.5 ? [this.me.x - p.x, this.me.y - p.y] : [Math.sin(this.cam.yaw), Math.cos(this.cam.yaw)], best = (f, m) => [1, -1].map(k => { const a = f(k, -1), b = f(k, 1), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return { l: [a, b], v: (c[0] - p.x) * e[0] + (c[1] - p.y) * e[1] - (inside(this.room.poly, c[0], c[1]) ? 0 : 1e6) }; }).sort((a, b) => b.v - a.v)[0].l, W = best((k, s) => toWorld(q, s * it.w / 2, k * (it.d / 2 + g))), D = best((k, s) => toWorld(q, k * (it.w / 2 + g), s * it.d / 2)); L.push({ a: W[0], b: W[1], cm: it.w, wide: 17, y: 1.6, small: 1 }, { a: D[0], b: D[1], cm: it.d, wide: 17, y: 1.7, small: 1 }); } return L;
  }

  /* ---- time ---- */
  touch() { this.dirty = true; this.n = 0; if (!this.raf && this.alive && !this.lost) { this.last = 0; this.raf = requestAnimationFrame(this.loop); } }
  loop(t) {
    if (this.hands) { this.raf = -1; this.hands.follow(); } this.raf = 0; if (!this.alive || this.lost || document.hidden) return; const gap = this.last ? t - this.last : 16, dt = Math.min(0.05, gap / 1000); this.last = t; const W = this.box.clientWidth, H = this.box.clientHeight; if (W < 2 || H < 2) return; let go = this.step(dt);
    if (go || this.dirty) {
      this.dirty = false; this.busy = (this.busy || 0) + 1; if (this.busy > 4) { this.gap = lerp(this.gap || gap, gap, 0.2); if (this.gap > 34 && this.q > 0.45) { this.q = Math.max(0.45, this.q * 0.82); this.gap = 24; } else if (this.gap > 40 && !this.p.low) { this.p.simple(); this.gap = 24; } else if (this.gap < 18 && this.q < 1 && this.busy % 30 === 0) this.q = Math.min(1, this.q * 1.12); }
      this.live(W, H, go || this.held ? this.q : 1); this.n = 0; this.wait = t; this.raf = requestAnimationFrame(this.loop); return;
    }
    this.busy = 0; if (this.held) { this.raf = requestAnimationFrame(this.loop); return; } // a finger is resting: stay sharp and ready
    if (!this.n) { if (t - this.wait < 90) { this.raf = requestAnimationFrame(this.loop); return; } if (!this.sharp) { this.live(W, H, 1); this.raf = requestAnimationFrame(this.loop); return; } if (this.o.onQuiet && this.quiet !== this.drawn) { this.quiet = this.drawn; this.o.onQuiet(); if (this.dirty) { this.raf = requestAnimationFrame(this.loop); return; } } if (this.o.quick || this.real && !this.real.slow || !this.p.begin(this.cv.width, this.cv.height)) return this.rest(); this.t0 = t; }
    const n = this.p.more(this.view(W, H)), each = (t - this.t0) / n, two = this.p.cycle; this.n = n; const last = n % two === 0 && (n >= PASSES || (n >= 8 && t - this.t0 + each * two > 2600) || (n >= two && t - this.t0 > 5000)); if (last || n === 12 || n === 24) { this.p.show(); this.drawn++; } if (last) return this.rest(); this.raf = requestAnimationFrame(this.loop);
  }
  rest() { this.passes = this.n; this.n = 0; if (this.o.onRest) this.o.onRest(this.passes); }
  live(W, H, q) { const r = Math.min(2, devicePixelRatio || 1) * q, w = Math.max(2, Math.round(W * r)), h = Math.max(2, Math.round(H * r)); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.sharp = q === 1; const v = this.view(W, H); this.p.draw({ ...v, w, h }); this.drawn++; if (this.hands) this.hands.place(v.M, W, H); }
  step(dt) {
    const c = this.cam, d = this.to, k = this.calm ? 1 : 1 - Math.exp(-dt * 11); let go = false; const now = performance.now();
    for (const q of ['yaw', 'pitch', 'zoom']) { const e = d[q] - c[q]; if (Math.abs(e) > 0.0008) { c[q] += e * k; go = true; } else if (e) { c[q] = d[q]; this.dirty = true; } } for (const i of [0, 1]) { const e = d.pan[i] - c.pan[i]; if (Math.abs(e) > 0.2) { c.pan[i] += e * k; go = true; } }
    if (this.fr !== this.far && !this.held) { let m = 0; this.fr = this.fr.map((v, i) => { const e = this.far[i] - v; m = Math.max(m, Math.abs(e)); return v + e * k; }); if (m < 0.5) this.fr = this.far; this.centre(); go = true; }
    if (this.in !== this.inTo) { this.in = this.calm ? this.inTo : clamp(this.in + Math.sign(this.inTo - this.in) * dt / 0.75, 0, 1); go = true; }
    const v = [Math.sin(c.yaw), Math.cos(c.yaw)]; this.ws.forEach((w, i) => { const g = this.inTo || w.n[0] * v[0] + w.n[1] * v[1] >= -0.08 ? 1 : 0, e = g - this.cut[i]; if (isNaN(e) || this.calm) { if (g !== this.cut[i]) this.dirty = true; this.cut[i] = g; } else if (Math.abs(e) > 0.004) { this.cut[i] += e * (1 - Math.exp(-dt * 8)); go = true; } else this.cut[i] = g; });
    for (const p of this.pose.values()) if (p.to !== undefined && !p.go) { const e = ((p.to - p.r) % 360 + 540) % 360 - 180; if (Math.abs(e) < 0.5 || this.calm) { if (e) go = true; p.r = p.to; p.to = undefined; } else { p.r += e * (1 - Math.exp(-dt * 24)); go = true; } if (go) this.p.stale = true; } else if (p.go) { const g = p.go, u = clamp((now - g.t0) / g.ms, 0, 1), e = ease(u); p.x = lerp(g.f.x, g.t.x, e); p.y = lerp(g.f.y, g.t.y, e); p.r = g.f.r + g.turn * e; p.k = lerp(g.f.k, 1, e); if (u >= 1) { Object.assign(p, g.t); p.go = null; } this.p.stale = true; go = true; }
    /* walking: along the way that was found, slower at its end */
    if (this.path && this.path.length && this.in > 0.9) { const m = this.me; let left = this.calm ? 1e9 : 170 * dt * Math.min(1, (this.path.length > 1 ? 40 : dist([m.x, m.y], this.path[0])) / 40 + 0.25); while (left > 0 && this.path.length) { const q = this.path[0], l = dist([m.x, m.y], q), s = Math.min(l, left); if (l > 0.01) { m.x += (q[0] - m.x) / l * s; m.y += (q[1] - m.y) / l * s; } left -= s; if (s >= l - 0.01) this.path.shift(); else break; } if (!this.path.length && this.o.onWalk) this.o.onWalk(); go = true; }
    { const m = this.me, e = (this.high || this.tall) - m.h; if (Math.abs(e) > 0.3) { m.h += this.calm || this.in < 0.05 ? e : e * (1 - Math.exp(-dt * 6)); go = true; } else m.h += e; }
    return go;
  }

  /* ---- fingers and keys ---- */
  at(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  ray(p, c) { const W = this.box.clientWidth, H = this.box.clientHeight; return rayFrom(this.look(W, H, c).M, p[0] / W * 2 - 1, 1 - p[1] / H * 2); }
  /* the standing wall that is seen at this spot of the picture, or -1 */
  wallAt(p) { const r = this.ray(p); let best = -1, bt = 1e9; this.ws.forEach((w, i) => { const k = r.d[0] * w.n[0] + r.d[2] * w.n[1]; if (k >= 0 || !this.inTo && !(this.cut[i] > 0.5)) return; const t = ((w.a[0] - r.o[0]) * w.n[0] + (w.a[1] - r.o[2]) * w.n[1]) / k, s = (r.o[0] + r.d[0] * t - w.a[0]) * w.t[0] + (r.o[2] + r.d[2] * t - w.a[1]) * w.t[1], y = r.o[1] + r.d[1] * t; if (t > 0 && t < bt && s >= 0 && s <= w.len && y >= 0 && y <= this.room.h) { bt = t; best = i; } }); return best; }
  floor(p, c) { const r = this.ray(p, c), t = -r.o[1] / r.d[1]; return t > 0 ? [r.o[0] + r.d[0] * t, r.o[2] + r.d[2] * t] : null; }
  fingers(on) {
    const cv = this.cv, P = new Map(); let far = false, start = null, two = null, tap = null, pan = null; const all = () => [...P].map(([id, p]) => ({ id, p })), shift = (A, B) => { if (!A || !B) return; const b = bounds(this.room.poly); for (const i of [0, 1]) this.to.pan[i] = clamp(this.to.pan[i] + A[i] - B[i], (b[i] - b[i + 2]) / 2, (b[i + 2] - b[i]) / 2); };
    const pair = () => { const [a, b] = [...P.values()]; return { d: Math.max(20, dist(a, b)), a: Math.atan2(b[1] - a[1], b[0] - a[0]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
    on(cv, 'pointerdown', e => { const hs = this.hands; if (hs && !P.size && !pan && e.pointerType === 'mouse' && (e.button === 2 || e.button === 0 && this.o.space && this.o.space())) { pan = { id: e.pointerId, p: this.at(e), p0: this.at(e), menu: e.button === 2, far: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } this.held = true; return; } if (e.button > 0 || pan) return; P.set(e.pointerId, this.at(e)); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ } const busy = hs && hs.down(e.pointerId, this.at(e), e.pointerType !== 'mouse', all()); if (P.size === 1) { far = false; start = this.at(e); const f = this.inTo && this.floor(start); this.grab = !!f && inside(this.room.poly, f[0], f[1]); } else { far = true; two = P.size === 2 && !busy ? pair() : null; } this.held = true; });
    on(cv, 'pointermove', e => {
      const o = P.get(e.pointerId), hs = this.hands; if (pan && pan.id === e.pointerId) { const p = this.at(e); if (!pan.far && dist(p, pan.p0) < 5) return; pan.far = true; if (!this.inTo) { shift(this.floor(pan.p), this.floor(p)); this.cam.pan = this.to.pan.slice(); } pan.p = p; this.touch(); return; }
      if (!o) { if (hs && e.pointerType === 'mouse') cv.style.cursor = hs.cursor(this.at(e)); return; } const p = this.at(e), dx = p[0] - o[0], dy = p[1] - o[1]; if (hs) { P.set(e.pointerId, p); if (hs.move(e.pointerId, p, all())) { if (hs.g) this.touch(); return; } } if (!far && dist(p, start) < 8) return; P.set(e.pointerId, p); const inn = this.inTo;
      if (P.size === 1) { if (!far) { far = true; return; } if (inn) { this.me.yaw -= dx * 0.0042 * this.me.fov; if (this.grab) this.stride(dy * 1.05); else this.me.pitch = clamp(this.me.pitch + dy * 0.0036 * this.me.fov, -1.1, 0.7); } else { this.to.yaw -= dx * 0.0075; this.to.pitch = clamp(this.to.pitch + dy * 0.0055, 0.2, 1.5); } this.touch(); return; }
      if (P.size !== 2 || !two) return; const q = pair(), k = two.d / q.d, tw = ((q.a - two.a + 3 * Math.PI) % TAU) - Math.PI;
      if (inn) { this.me.fov = clamp(this.me.fov * k, 0.45, 1.5); } else { const A = this.floor(two.m); this.to.zoom = clamp(this.to.zoom * k, 0.3, 1.5); this.to.yaw += tw; Object.assign(this.cam, { yaw: this.to.yaw, zoom: this.to.zoom }); const B = this.floor(q.m), b = bounds(this.room.poly); if (A && B) for (const i of [0, 1]) this.to.pan[i] = clamp(this.to.pan[i] + A[i] - B[i], (b[i] - b[i + 2]) / 2, (b[i + 2] - b[i]) / 2) * (this.to.zoom >= 1 ? 0 : 1); this.cam.pan = this.to.pan.slice(); } two = q; this.touch();
    });
    const up = e => {
      const hs = this.hands; if (pan && pan.id === e.pointerId) { const q = pan; pan = null; this.held = false; this.touch(); if (!q.far && q.menu && hs && e.type === 'pointerup') hs.menu(q.p0); return; }
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId); const busy = hs && hs.up(e.pointerId, all()); two = P.size === 2 && !busy ? pair() : null; if (P.size) return; this.held = false; this.touch(); if (far || busy || e.type === 'pointercancel') { tap = null; return; }
      const p = this.at(e), t = e.timeStamp; /* when the finger did it, not when a busy phone got round to it */ if (tap && t - tap.t < 340 && dist(p, tap.p) < 44) { tap = null; this.stand(!this.inTo, p); return; } tap = { t, p }; if (hs) { if (!hs.tap(p, e.pointerType !== 'mouse') && this.inTo) { const f = this.floor(p); if (f && inside(this.room.poly, f[0], f[1])) this.walk(f); } this.touch(); return; } const it = pick(this.ray(p), this.room.items), id = it && !(FLAT(it.kind) && this.inTo) ? it.id : null, q = this.floor(p), f = q && inside(this.room.poly, q[0], q[1]) ? q : null, w = id || f || !this.o.onWall ? -1 : this.wallAt(p);
      if (id !== this.hot) { this.hot = id; if (this.o.onPick) this.o.onPick(id); } if (id) { this.touch(); return; }
      if (f && this.inTo) this.walk(f); else if (f && this.o.onFloor) this.o.onFloor(); else if (w >= 0) this.o.onWall(w); this.touch();
    };
    on(cv, 'pointerup', up); on(cv, 'pointercancel', up); on(cv, 'contextmenu', e => e.preventDefault()); on(cv, 'touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // or the tap goes on to a button that comes up under the finger
    on(cv, 'wheel', e => { e.preventDefault(); const k = e.deltaY > 0 ? 1.08 : 0.93; if (this.inTo) this.me.fov = clamp(this.me.fov * k, 0.45, 1.5); else if (this.hands) { const p = this.at(e), A = this.floor(p, this.to); this.to.zoom = clamp(this.to.zoom * k, 0.3, 1.5); if (this.to.zoom >= 1) this.to.pan = [0, 0]; else shift(A, this.floor(p, this.to)); } else this.to.zoom = clamp(this.to.zoom * k, 0.3, 1.5); this.touch(); }, { passive: false });
    on(cv, 'keydown', e => { if (this.hands && this.hands.key(e)) { e.preventDefault(); this.touch(); return; } const s = { ArrowLeft: [0.16, 0], ArrowRight: [-0.16, 0], ArrowUp: [0, 0.09], ArrowDown: [0, -0.09] }[e.key], z = { '+': 0.88, '=': 0.88, '-': 1.14 }[e.key]; if (s) { if (this.inTo) { this.me.yaw -= s[0]; this.me.pitch = clamp(this.me.pitch + s[1], -1.1, 0.7); } else { this.to.yaw += s[0]; this.to.pitch = clamp(this.to.pitch + s[1], 0.2, 1.5); } } else if (z) { if (this.inTo) this.me.fov = clamp(this.me.fov * z, 0.45, 1.5); else this.to.zoom = clamp(this.to.zoom * z, 0.3, 1.5); } else if (e.key === 'Enter') this.stand(!this.inTo); else return; e.preventDefault(); this.touch(); });
  }
  /* ---- on foot ---- */
  walk(to) { if (!this.ways) this.ways = new Ways(this.room); this.path = this.ways.to([this.me.x, this.me.y], to); this.high = 0; this.touch(); }
  /* one stride straight on (cm, back when negative); along a wall or a piece when that is in the way */
  stride(cm) {
    const m = this.me, R = this.room; this.path = null; if (!free(R, m.x, m.y, BODY - 1)) { if (Math.abs(cm) > 1) this.walk([m.x + Math.sin(m.yaw) * 60 * Math.sign(cm), m.y - Math.cos(m.yaw) * 60 * Math.sign(cm)]); return; }
    this.high = 0; const n = Math.max(1, Math.ceil(Math.abs(cm) / 4)), dx = Math.sin(m.yaw) * cm / n, dy = -Math.cos(m.yaw) * cm / n; for (let i = 0; i < n; i++) { if (free(R, m.x + dx, m.y + dy, BODY)) { m.x += dx; m.y += dy; } else if (Math.abs(dx) > 0.02 && free(R, m.x + dx, m.y, BODY)) m.x += dx; else if (Math.abs(dy) > 0.02 && free(R, m.x, m.y + dy, BODY)) m.y += dy; else break; }
  }
  /* stand or sit at a known place: { x, y, yaw, pitch, h: eye height when sitting } */
  be(at) { this.path = null; this.high = at.h || 0; Object.assign(this.me, { x: at.x, y: at.y, yaw: at.yaw, pitch: at.pitch === undefined ? -0.14 : at.pitch, fov: 1.15 }); if (!this.inTo) { this.me.h = this.high || this.tall; this.hot = null; this.inTo = 1; if (this.o.onStand) this.o.onStand(true); } this.touch(); }
  eye(cm) { this.tall = cm; this.touch(); }

  /* ---- light and looks ---- */
  light(o) { this.p.setLight(o); this.touch(); }
  /* the same view in another light, small, as dots. Painted at once, without waiting for the soft light */
  small(o, w, h) { if (this.lost) return null; const was = this.p.want, hot = this.hot, pad = this.pad; this.hot = null; this.pad = { l: 0, r: 0, t: 0, b: 0 }; const v = this.view(w, h, true); this.hot = hot; this.pad = pad; try { this.p.setLight(o); return this.p.read(w, h, fb => this.p.draw({ ...v, tapes: null, wipe: undefined, fb, w, h })); } finally { this.p.setLight(was); this.touch(); } }

  /* step into the room, near the spot that was tapped, or out again */
  stand(on, p) {
    this.path = null; this.high = 0; const f = this.real && this.real.R.from; if (on && !this.inTo && !p && f) return this.be({ x: f.x, y: f.y, h: f.h, yaw: f.yaw, pitch: clamp(f.pitch, -0.6, 0.3) }); // as it is: where the photo was taken
    if (on && !this.inTo) {
      /* stand where most of the room can be seen: near the tapped spot, else anywhere free */
      const b = bounds(this.room.poly), R = this.room, want = p && this.floor(p), at = want && inside(R.poly, want[0], want[1]) ? want : null, half = Math.atan(Math.tan(0.575) * Math.min(1.2, this.box.clientWidth / Math.max(1, this.box.clientHeight))), things = R.items.filter(i => !FLAT(i.kind)).map(i => ({ x: i.x, y: i.y, a: Math.sqrt(i.w * i.h) / 130 * (/sofa|corner|bed|dining/.test(i.kind) ? 1.7 : 1) })); for (const w of this.p.win) things.push({ x: w.c[0], y: w.c[2], a: 1.5 });
      const leaf = R.openings.filter(o => o.kind === 'door' && o.swing !== 'out').map(o => { const w = this.ws[o.wall], s = o.hinge === 'b' ? -1 : 1, h = onWall(w, s > 0 ? o.at : o.at + o.w, 0), a = 1.257; return [h, [h[0] + (w.t[0] * s * Math.cos(a) + w.n[0] * Math.sin(a)) * o.w, h[1] + (w.t[1] * s * Math.cos(a) + w.n[1] * Math.sin(a)) * o.w]]; }), block = [...leaf, ...this.ws.map(w => [onWall(w, 1, 3), onWall(w, w.len - 1, 3)])];
      let best = null, bv = -1e9; for (const r of [28, 16, 6]) { if (best) break; for (let x = b[0] + 14; x < b[2]; x += 22) for (let y = b[1] + 14; y < b[3]; y += 22) { if (!free(R, x, y, r)) continue; if (leaf.some(l => away([x, y], l) < 34)) continue; const near0 = at ? -dist([x, y], at) / 40 : 0; if (at && near0 < bv - 6) continue; const seen = things.map(q => !block.some(l => crossing([x, y], [q.x, q.y], l[0], l[1]))); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, f = [Math.sin(a), -Math.cos(a)]; let v = near0; for (const [j, q] of things.entries()) { if (!seen[j]) continue; const dx = q.x - x, dy = q.y - y, n = Math.hypot(dx, dy) || 1, c = Math.acos(clamp((dx * f[0] + dy * f[1]) / n, -1, 1)); v += q.a * (1 - ease(clamp((c - half * 0.7) / (half * 0.8), 0, 1))) * clamp((n - 70) / 130, -0.5, 1); } let l = 0; while (l < 160 && inside(R.poly, x + f[0] * (l + 20), y + f[1] * (l + 20))) l += 20; v += (l - 160) / 60; if (v > bv) { bv = v; best = [x, y, a]; } } } }
      const [x, y, yaw] = best || [...this.mid, -this.cam.yaw]; this.me = { x, y, yaw, pitch: -0.2, fov: 1.15, h: this.tall };
    }
    this.inTo = on ? 1 : 0; this.touch(); if (this.o.onStand) this.o.onStand(!!on);
  }

  /* a canvas of w × h dots. o: cam { yaw, pitch }, pad (dots of that canvas), passes, light, inside: false, tapes: false, clear: true */
  async take(w, h, o = {}) {
    const { cam, pad, hot, wipe } = this, was = this.p.want, u = this.in, cut = this.cut; cancelAnimationFrame(this.raf); this.raf = 0; const alive = this.alive; this.alive = false; // nothing else may draw meanwhile
    try { this.hot = null; this.wipe = undefined; this.pad = { l: 0, r: 0, t: 0, b: 0, ...(o.pad || {}) }; if (o.inside === false) this.in = 0; if (o.cam) { this.cam = { zoom: 1, pan: [0, 0], ...o.cam }; const s = [Math.sin(this.cam.yaw), Math.cos(this.cam.yaw)]; this.cut = this.ws.map(q => (q.n[0] * s[0] + q.n[1] * s[1] >= -0.08 ? 1 : 0)); } if (o.light) this.p.setLight(o.light); const v = this.view(w, h, true); if (this.in > 0) v.roof = true; if (o.tapes === false) v.tapes = null; return await this.p.still(v, w, h, o.passes || 48, o.limit); }
    finally { Object.assign(this, { cam, pad, hot, wipe, in: u, cut, alive: alive && !this.gone }); if (this.alive) { if (o.light) this.p.setLight(was); this.touch(); } }
  }
  /* a picture to share, on paper colour */
  async picture(w = 1200, h = 1200) {
    const k = Math.min(1, this.p.maxTex / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k); this.step(0); const c = el('canvas', '', { width: w, height: h }), x = c.getContext('2d'); x.fillStyle = this.o.paper || '#F4EEE2'; x.fillRect(0, 0, w, h);
    if (this.lost) drawFlat(x, this.room, { x: w * 0.04, y: h * 0.04, w: w * 0.92, h: h * 0.92, pose: this.pose }); else { const pad = this.pad, hot = this.hot; this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.hot = null; const v = this.view(w, h, true); this.pad = pad; this.hot = hot; cancelAnimationFrame(this.raf); this.raf = 0; try { x.drawImage(await this.p.still(v, w, h, 48), 0, 0); } finally { this.touch(); } }
    return new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
  }
  stop() { this.gone = true; this.alive = false; cancelAnimationFrame(this.raf); this.raf = 0; this.off.forEach(f => f()); this.ro.disconnect(); this.plan(false); this.asIs(null); cancelAnimationFrame(this.raf); this.raf = 0; this.p.end(); this.cv.remove(); }
}

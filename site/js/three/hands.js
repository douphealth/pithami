/* Hands in the 3D view: pull the chosen piece across the floor, slide what hangs on a wall, slide a door or a window, pull a wall in or out, turn a piece with a round handle.
   Where a thing may land, whether it fits, and undo are not decided here: that is fit.js and the plan's own list of answers (plan.on), so both views follow one rule.
     new Hands(stage, { plan, at() the screen, room(), sel(), open(), turn(), wallSize(i), details(), key(e, arrow), moved(), words(key, values) })
   stage.hands is asked by the stage: down, move, up, tap, menu, key, follow (once per picture), tapes, place (the round handles), look (what the painter marks).
   A drag moves something only when it starts on the chosen thing, or on a piece that was pressed for a moment. Every other drag turns the view as before. */
import { walls, onWall, inside, toWorld, pick, project, bounds, clamp, dist, FLAT, upOf, kindOf, facing, isWindow, isRug, RAD, el } from './base.js';
import { snap, gaps, moveOpening, pushIn, edges, ahead } from '../fit.js';
import { turn } from '../geom.js';
import { pushWall, isBend } from '../push.js';
import { icon } from '../dom.js';
import { metres } from '../words.js';
import { buzz } from '../plan.js';

const HOLD = 380, FAR = 6, OUT = [-46, 3], clone = v => JSON.parse(JSON.stringify(v)), near = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
export const hangs = it => { const k = kindOf(it); return !!(k.back && (k.up || k.sky)); };
export class Hands {
  constructor(stage, o) {
    this.s = stage; this.o = o; this.wall = -1; this.c = this.g = null; this.off = []; stage.hands = this;
    this.knob = this.round('mv-knob', 'turn', () => { const id = o.sel(); return id && { k: 'turn', id }; }, () => o.turn()); this.grip = this.round('mv-grip', 'pull', () => this.mark(), () => { if (this.wall >= 0) o.wallSize(this.wall); });
  }
  /* a round button that lies on the picture and can also be pulled */
  round(cls, name, what, click) {
    const b = el('button', 'mv-r ' + cls, { type: 'button', hidden: true }), s = this.s; if (name === 'turn') b.append(icon('turn')); else { const q = icon('move'); q.firstChild.setAttribute('d', 'M12 3v18M7.500 7.500L12 3l4.500 4.500M7.500 16.500L12 21l4.500-4.500'); b.append(q); } let far = false;
    b.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); far = false; const h = what(); if (!h) return; try { b.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } this.c = { id: e.pointerId, p0: s.at(e), p: s.at(e), h, on: true, touch: e.pointerType === 'touch', knob: true }; });
    b.addEventListener('pointermove', e => { if (!this.c && !this.g || (this.g || this.c).id !== e.pointerId) return; if (this.move(e.pointerId, s.at(e), []) && this.g) { far = true; s.held = true; s.touch(); } });
    const up = e => { if (!this.c && !this.g || (this.g || this.c).id !== e.pointerId) return; s.held = false; this.up(e.pointerId, []); s.touch(); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('click', e => { e.stopPropagation(); if (far) { far = false; return; } click(); }); b.addEventListener('contextmenu', e => e.preventDefault()); s.box.append(b); return b;
  }
  stop() { clearTimeout(this.timer); this.knob.remove(); this.grip.remove(); this.s.hands = null; }

  /* ---- what is under the finger ---- */
  item(id) { return this.o.room().items.find(i => i.id === id); }
  opening(id) { return this.o.room().openings.find(i => i.id === id); }
  /* the door leaves, standing open as they are drawn */
  leaves() { const R = this.s.room, ws = this.s.ws; return R.openings.filter(o => o.kind === 'door' && ws[o.wall]).map(o => { const w = ws[o.wall], s = o.hinge === 'b' ? -1 : 1, n = o.swing === 'out' ? -1 : 1, a = 72 * RAD, h = onWall(w, s > 0 ? o.at : o.at + o.w, n < 0 ? -11 : 0), v = [w.t[0] * s * Math.cos(a) + w.n[0] * n * Math.sin(a), w.t[1] * s * Math.cos(a) + w.n[1] * n * Math.sin(a)]; return { id: o.id, kind: 'other', x: h[0] + v[0] * o.w / 2, y: h[1] + v[1] * o.w / 2, r: Math.atan2(v[1], v[0]) / RAD, w: o.w, d: 6, h: o.h }; }); }
  stands(i) { return this.s.inTo ? true : this.s.cut[i] > 0.5; }
  /* where the line of sight meets a wall, its front moved off cm into the room: { s along, y height, t } */
  onto(r, w, off = 0) { const k = r.d[0] * w.n[0] + r.d[2] * w.n[1]; if (Math.abs(k) < 0.04) return null; const t = ((w.a[0] + w.n[0] * off - r.o[0]) * w.n[0] + (w.a[1] + w.n[1] * off - r.o[2]) * w.n[1]) / k; return t > 0 ? { t, k, s: (r.o[0] + r.d[0] * t - w.a[0]) * w.t[0] + (r.o[2] + r.d[2] * t - w.a[1]) * w.t[1], y: r.o[1] + r.d[1] * t } : null; }
  flat(p, y = 0) { const r = this.s.ray(p), t = (y - r.o[1]) / r.d[1]; return t > 0 && t < 9000 ? [r.o[0] + r.d[0] * t, r.o[2] + r.d[2] * t] : null; }
  wallUnder(r) { let best = null; const H = this.s.room.h; for (const w of this.s.ws) { if (!this.stands(w.i)) continue; const q = this.onto(r, w); if (q && q.k < 0 && q.s >= 0 && q.s <= w.len && q.y >= 0 && q.y <= H && (!best || q.t < best.t)) best = { ...q, i: w.i, w }; } return best; }
  hit(p, touch) { return this.may(this.thing(p, touch)); }
  thing(p, touch) {
    const s = this.s, r = s.ray(p), R = s.room, q = {}, it = pick(r, R.items, q), leaf = {}, L = pick(r, this.leaves(), leaf), W = this.wallUnder(r), m = touch ? 7 : 2, up = t => r.o[1] + r.d[1] * t; if (it && isRug(it)) q.t -= 200; // pick() keeps rugs behind what stands on them
    if (it && (!W || q.t < W.t + 2) && !(L && leaf.t < q.t)) return { k: 'item', id: it.id, y: up(q.t), t: q.t }; if (L && (!W || leaf.t < W.t + 2)) return { k: 'open', id: L.id, y: up(leaf.t) };
    if (W) { const o = R.openings.find(o => o.wall === W.i && W.s > o.at - m && W.s < o.at + o.w + m && W.y > o.sill - m && W.y < o.sill + o.h + m); return o ? { k: 'open', id: o.id, y: W.y } : { k: 'wall', i: W.i, y: W.y }; }
    const f = s.floor(p); if (f && !s.inTo) for (const w of s.ws) { if (this.stands(w.i)) continue; const d = (f[0] - w.a[0]) * w.n[0] + (f[1] - w.a[1]) * w.n[1], a = (f[0] - w.a[0]) * w.t[0] + (f[1] - w.a[1]) * w.t[1]; if (d < OUT[0] || d > OUT[1] + m || a < -8 || a > w.len + 8) continue; const o = R.openings.find(o => o.wall === w.i && d > -18 && a > o.at - m && a < o.at + o.w + m); return o ? { k: 'open', id: o.id, y: 0 } : { k: 'wall', i: w.i, y: 0 }; }
    return { k: 'floor' };
  }
  /* the chosen thing, also when the finger is a little beside a small one */
  grabbed(p, touch) {
    const h = this.hit(p, touch), id = this.o.sel(), it = id && this.item(id); if (this.mine(h) || !it || h.k === 'item') return h; const s = this.s, W = s.box.clientWidth, H = s.box.clientHeight, q = project(s.look(W, H).M, it.x, upOf(it) + it.h / 2, it.y);
    return Math.hypot((q[0] * 0.5 + 0.5) * W - p[0], (0.5 - q[1] * 0.5) * H - p[1]) < (touch ? 28 : 12) ? { k: 'item', id, y: upOf(it) + it.h / 2 } : h;
  }
  may(h) { const at = this.o.at(); return at === 'answer' || at === 'size' && h.k === 'wall' ? h : { k: 'floor' }; } // on the other screens the 3D picture is only looked at
  mine(h) { return h.k === 'item' ? h.id === this.o.sel() : h.k === 'open' ? h.id === this.o.open() : h.k === 'wall' ? h.i === this.wall : false; }
  mark() { const o = this.o.open(); return o ? { k: 'open', id: o } : this.wall >= 0 ? { k: 'wall', i: this.wall } : null; }

  /* ---- fingers. Each says true when the stage must not turn the view ---- */
  down(id, p, touch, all) {
    if (all.length > 1) { const g = this.g || this.c && this.c.on && this.c.h.k === 'item' && this.begin(); clearTimeout(this.timer); if (g && this.g.k === 'item' && all.length === 2) { this.twist(all); return true; } if (this.g) this.finish(); this.c = null; return false; }
    const h = this.grabbed(p, touch); this.dead = false; this.c = { id, p0: p, p, h, on: this.mine(h), touch }; clearTimeout(this.timer); if (h.k === 'item' && !this.c.on) this.timer = setTimeout(() => { if (!this.c || this.c.on) return; this.c.on = true; this.c.held = true; this.s.hot = h.id; buzz(12); this.s.touch(); }, HOLD); return this.c.on;
  }
  move(id, p, all) {
    const s = this.s; if (this.dead) return true; if (this.g) { if (this.g.id === id) this.g.p = p; if (this.g.twist) this.g.all = all; this.moved = true; return true; } const c = this.c; if (!c) return false; c.p = p; const d = dist(p, c.p0); if (d < FAR) return true;
    if (!c.on) { if (d < 8) return true; clearTimeout(this.timer); this.c = null; return false; } if (this.begin()) { this.g.p = p; this.moved = true; } else this.dead = true; s.touch(); return true;
  }
  /* true when this finger was busy here and no tap may follow */
  up(id, all) {
    clearTimeout(this.timer); if (this.dead) { if (!all.length) { this.dead = false; this.c = null; } return true; } const g = this.g; if (!g) { const c = this.c; if (!all.length) this.c = null; return !!(c && c.gone); }
    this.follow(); if (g.twist && all.length) { g.twist = null; const it = this.item(g.h.id); g.id = all[0].id; g.p0 = g.p = all[0].p; g.q = [it.x, it.y]; g.a = this.flat(g.p0, g.y); return true; } if (all.length) return true; this.finish(); return true;
  }
  /* a short touch. True when it chose something; the floor is left to the stage, where one may walk */
  tap(p, touch) {
    if (this.o.at() !== 'answer' && this.o.at() !== 'size') return true; const h = this.hit(p, touch), s = this.s, on = this.o.plan.on; if (h.k === 'item' && !(s.inTo && FLAT(this.item(h.id).kind))) { this.wall = -1; s.hot = h.id; on.pick(h.id); return true; }
    if (h.k === 'open') { this.wall = -1; s.hot = null; on.open(h.id); buzz(4); return true; } s.hot = null; if (h.k === 'wall' && !isBend(s.room.poly, h.i)) { on.pick(null); this.wall = h.i; buzz(4); s.touch(); return true; } this.wall = -1; on.pick(null); return false;
  }
  cursor(p) { const h = this.hit(p, false); return this.g ? 'grabbing' : this.mine(h) ? 'move' : h.k === 'floor' || h.k === 'wall' && isBend(this.s.room.poly, h.i) ? '' : 'pointer'; }
  menu(p) { const h = this.hit(p, false); if (h.k === 'item') { this.tap(p, false); this.o.details(); } else if (h.k !== 'floor') this.tap(p, false); }

  /* ---- something is in the hand ---- */
  begin() {
    const c = this.c, h = c.h, s = this.s, P = this.o.plan, R = this.o.room(), eye = () => s.look(s.box.clientWidth, s.box.clientHeight).eye[1]; let g = null; this.c = null;
    if (h.k === 'item' || h.k === 'turn') {
      const it = this.item(h.id); if (!it) return false; if (it.lock) { if (this.o.sel() !== it.id) P.on.pick(it.id); P.on.locked(it.id); return false; } this.wall = -1; g = { k: h.k, hit: { k: 'item', id: it.id }, q: [it.x, it.y], r: it.r };
      if (h.k === 'turn') { const f = this.flat(c.p0) || [it.x, it.y + 1]; g.an = Math.atan2(f[1] - it.y, f[0] - it.x); g.last = turn(it.r); }
      else { const top = eye() * 0.7; g.y = FLAT(it.kind) && !hangs(it) && upOf(it) < 5 ? 0 : clamp(h.y || 0, 0, Math.min(upOf(it) + it.h, top)); g.a = this.flat(c.p0, g.y); g.hang = hangs(it); if (g.hang) this.hook(g, it, c.p0); else if (!g.a) return false; } P.on.grab(it.id);
    } else if (h.k === 'open') { const o = this.opening(h.id); if (!o) return false; P.on.grab(null); g = { k: 'open', hit: { k: 'open', id: o.id }, room: clone(R), wall: o.wall, mid: o.at + o.w / 2, y: clamp(h.y === undefined ? o.sill + o.h / 2 : h.y, 0, eye() * 0.7) }; this.rail(g, c.p0); }
    else if (h.k === 'wall') { const w = walls(R.poly)[h.i]; if (!w || isBend(R.poly, h.i)) return false; g = { k: 'wall', hit: { k: 'wall', i: h.i }, w, poly: clone(R.poly), y: clamp(h.y === undefined ? this.gripY(h.i) : h.y, 0, eye() * 0.7), n: 0 }; g.a = this.flat(c.p0, g.y); if (!g.a) return false; P.on.grab(null); }
    else return false; Object.assign(g, { id: c.id, p0: c.p0, p: c.p, h, touch: c.touch }); this.g = g; this.calm = P.o.calm; P.o.calm = true; s.hot = g.hit.k === 'item' ? g.hit.id : null; buzz(4); return true;
  }
  finish() { const g = this.g, P = this.o.plan; if (!g) return; this.g = null; P.o.calm = this.calm; P.on.drop(g.hit); this.s.touch(); }
  /* two fingers on one piece: the rule of the plan, five degrees at a time, caught at every quarter */
  twist(all) { const g = this.g, it = this.item(g.h.id), [a, b] = all.map(q => q.p); g.twist = { an: Math.atan2(b[1] - a[1], b[0] - a[0]), r: it.r, x: it.x, y: it.y }; g.all = all; }
  set(it, r, x, y) { if (r === it.r) return; if (r % 45 === 0) buzz(8); it.r = r; it.x = x; it.y = y; pushIn(this.o.room(), it); this.after(it); }
  after(it) { this.o.plan.after(it); this.o.moved(); }
  /* the grabbed spot of something on a wall, along that wall */
  rail(g, p) { const w = walls(g.room.poly)[g.wall], q = this.stands(g.wall) && this.onto(this.s.ray(p), w); g.a = this.flat(p, g.y); g.off = q ? q.s - g.mid : 0; }
  hook(g, it, p) { let best = null, m = 1e9; for (const w of this.s.ws) { const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = Math.abs((it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - it.d / 2) + Math.max(0, -s, s - w.len) + Math.abs(near(facing(w.n), it.r)) / 9; if (d < m) { m = d; best = w; } } g.wall = best.i; g.mid = (it.x - best.a[0]) * best.t[0] + (it.y - best.a[1]) * best.t[1]; const q = this.stands(best.i) && this.onto(this.s.ray(p), best, it.d); g.off = q ? q.s - g.mid : 0; }
  /* where on which wall the finger now holds it: [wall, middle] or null when no standing wall helps */
  along(g, W, thick = 0) {
    const r = this.s.ray(g.p), w = W[g.wall], q = this.stands(g.wall) && this.onto(r, w, thick), u = this.wallUnder(r); if (u && u.i !== g.wall && !(q && q.k < -0.04 && q.s - g.off > 0 && q.s - g.off < w.len)) return [W[u.i], u.s]; return q && q.k < -0.04 ? [w, q.s - g.off] : null;
  }
  scale() { const g = this.g, a = this.flat(g.p, g.y || 0), b = this.flat([g.p[0] + 10, g.p[1]], g.y || 0); return a && b ? 10 / Math.max(0.01, dist(a, b)) : 1; } // px for one cm where the finger is
  /* once per picture, with the newest place of the finger */
  follow() {
    if (!this.moved || !this.g) return; this.moved = false; const g = this.g, P = this.o.plan, R = this.o.room(), b = bounds(R.poly);
    if (g.hit.k === 'item') {
      const it = this.item(g.hit.id); if (!it) return; if (g.twist) { if (g.all.length < 2) return; const [x, y] = g.all.map(q => q.p), t = g.twist, raw = turn(t.r + (Math.atan2(y[1] - x[1], y[0] - x[0]) - t.an) / RAD), q = Math.round(raw / 90) * 90; this.set(it, turn(Math.abs(raw - q) < 9 ? q : Math.round(raw / 5) * 5), t.x, t.y); return; }
      if (g.k === 'turn') { const f = this.flat(g.p); if (!f) return; const raw = turn(g.r + (Math.atan2(f[1] - g.q[1], f[0] - g.q[0]) - g.an) / RAD), all = [0, 45, 90, 135, 180, 225, 270, 315, ...walls(R.poly).filter(w => Math.abs(w.n[0] * w.n[1]) > 1e-3).flatMap(w => [0, 90, 180, 270].map(k => turn(facing(w.n) + k)))]; let best = g.last, m = Math.abs(near(raw, best)) - 4; for (const r of all) { const d = Math.abs(near(raw, r)); if (d < m) { m = d; best = r; } } g.last = best; this.set(it, best, g.q[0], g.q[1]); return; }
      const pull = Math.min(12, 12 / this.scale()); let n = null;
      if (g.hang) { const W = walls(R.poly), a = this.along(g, W, it.d); let w, s; if (a) [w, s] = a; else { const f = this.flat(g.p, g.y); if (!f || !g.a) return; const x = g.q[0] + f[0] - g.a[0], y = g.q[1] + f[1] - g.a[1]; let m = 1e9; for (const q of W) { if (q.len < it.w * 0.6) continue; const c = clamp((x - q.a[0]) * q.t[0] + (y - q.a[1]) * q.t[1], 0, q.len), d = dist(onWall(q, c), [x, y]); if (d < m) { m = d; w = q; s = c; } } } if (!w || w.len < it.w * 0.6) return; if (w.i !== g.seen) { if (g.seen !== undefined) buzz(8); g.seen = w.i; } const c = onWall(w, w.len < it.w ? w.len / 2 : clamp(s, it.w / 2, w.len - it.w / 2), it.d / 2); n = snap(R, { ...it, r: facing(w.n) }, c[0], c[1], pull); }
      else { const f = this.flat(g.p, g.y); if (!f) return; n = snap(R, it.id, clamp(g.q[0] + f[0] - g.a[0], b[0], b[2]), clamp(g.q[1] + f[1] - g.a[1], b[1], b[3]), pull); }
      const key = n.to.join(); if (key !== g.to && n.to.length && key.length > (g.to || '').length) buzz(6); g.to = key; it.x = n.x; it.y = n.y; it.r = n.r; this.after(it);
    } else if (g.k === 'open') {
      const W = walls(g.room.poly), a = this.along(g, W); let c; if (a) c = onWall(a[0], clamp(a[1], 1, a[0].len - 1)); else { const f = this.flat(g.p, g.y); if (!f || !g.a) return; const m = onWall(W[g.wall], g.mid); c = [m[0] + f[0] - g.a[0], m[1] + f[1] - g.a[1]]; }
      const was = this.opening(g.hit.id), r = moveOpening(g.room, g.hit.id, c[0], c[1]), o = r.openings.find(q => q.id === g.hit.id); if (o && was && o.wall === was.wall && o.at === was.at && o.w === was.w) return; if (o && was && o.wall !== was.wall) buzz(8); P.on.slide(r); this.o.moved();
    } else { const f = this.flat(g.p, g.y); if (!f) return; const k = Math.round((f[0] - g.a[0]) * g.w.n[0] + (f[1] - g.a[1]) * g.w.n[1]); if (k === g.n) return; g.n = k; P.on.pull(pushWall(g.poly, g.w.i, k), g.w.i); }
  }

  /* ---- what is seen of it ---- */
  look() { const P = this.o.plan, G = P.glow, m = this.g && this.g.hit.k === 'item' && !this.g.hang && G && G.cv ? G : null; return { bad: P.o.hot && P.o.hot.size ? P.o.hot : null, wall: this.o.open() ? -1 : this.wall, stain: m }; }
  /* the tapes instead of the usual ones, or more of them. null: only the usual ones */
  tapes() {
    const g = this.g, s = this.s, R = s.room, L = [], T = (a, b, cm, o) => { if (cm >= 1) L.push({ a, b, cm: Math.round(cm), wide: 17, y: 2, small: 1, over: 1, ...o }); };
    if (g && g.hit.k === 'item') { const it = this.item(g.hit.id); if (!it || g.k === 'turn' || g.twist) return null; if (g.hang) { const w = s.ws.reduce((m, w) => { const d = Math.abs((it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - it.d / 2) + Math.abs(near(facing(w.n), it.r)); return d < m.d ? { d, w } : m; }, { d: 1e9 }).w, c = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], y = clamp(upOf(it) + it.h / 2, 12, R.h - 12); for (const [a, b] of [[0, c - it.w / 2], [c + it.w / 2, w.len]]) if (b - a >= 1) this.stands(w.i) ? L.push(this.upright(w, a, b, y)) : T(onWall(w, a, 14), onWall(w, b, 14), b - a); return { L, only: true }; } const G = gaps(this.o.room(), it.id) || {}; for (const k in G) T(G[k].a, G[k].b, G[k].cm); return { L, only: true }; }
    const o = this.o.open() && R.openings.find(q => q.id === this.o.open()), w = s.ws[o ? o.wall : g && g.k === 'wall' ? g.w.i : this.wall]; if (!w) return null;
    if (o) { for (const [a, b] of [[0, o.at], [o.at, o.at + o.w], [o.at + o.w, w.len]]) if (b - a >= 1) this.stands(w.i) && !isWindow(o) ? T(onWall(w, a, 16), onWall(w, b, 16), b - a) : this.stands(w.i) ? L.push(this.upright(w, a, b, Math.max(12, (o.sill || 24) - 12))) : T(onWall(w, a, 16), onWall(w, b, 16), b - a); return { L }; }
    if (this.stands(w.i)) L.push(this.upright(w, 0, w.len, R.h - 14)); if (g) { const c = onWall(w, w.len / 2, 1), q = ahead({ x: c[0], y: c[1], r: facing(w.n) }, 0, 1, edges(R, () => true, s.ws)); if (q) T(q.a, q.b, q.cm + 1); } return { L };
  }
  upright(w, a, b, y) { const p = (s, h) => { const q = onWall(w, s, 1.6); return [q[0], h, q[1]]; }; return { P: [p(a, y + 8.5), p(b, y + 8.5), p(b, y - 8.5), p(a, y - 8.5)], cm: Math.round(b - a), wide: 17, small: 1 }; }
  gripY(i) { return this.stands(i) ? Math.min(110, this.s.room.h / 2) : 0; }
  /* the round handles follow what they belong to */
  place(M, W, H) {
    const s = this.s, id = this.o.at() === 'answer' && this.o.sel(), it = id && s.room.items.find(i => i.id === id), p = it && s.pose.get(id), at = (b, x, y, z, a = 0) => { const q = project(M, x, y, z); if (q[2] < 5) { b.hidden = true; return; } const X = clamp((q[0] * 0.5 + 0.5) * W, 28, W - 28), Y = clamp((0.5 - q[1] * 0.5) * H, 28, H - 28), k = `translate(${Math.round(X - 24)}px,${Math.round(Y - 24)}px)`; if (b.pos !== k) b.style.transform = b.pos = k; if (b.an !== a) { b.an = a; b.firstChild.style.transform = a ? `rotate(${a}deg)` : ''; } if (b.hidden) b.hidden = false; }, t = this.o.words, busy = this.g && this.g.k !== 'turn', tiny = H < 200 && !this.g; // a very small picture stays free: the panel has the same button, and things are pulled by themselves
    if (tiny) { this.knob.hidden = this.grip.hidden = true; return; }
    if (p && !it.lock && !busy && !hangs(it) && !kindOf(it).sky && s.hot === id) { /* at the corner that is nearest to the eye and in the room; while it is turned, always the same one */ const o = { ...it, ...p }, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => toWorld(o, a * (it.w / 2 + 24), b * (it.d / 2 + 24))); if (!this.g) this.corner = C.map((q, i) => [project(M, q[0], 0, q[1])[1] + (inside(s.room.poly, q[0], q[1]) ? 0 : 0.5), i]).sort((a, b) => a[0] - b[0])[0][1]; const q = C[this.corner || 0], a = project(M, p.x, 0, p.y), b = project(M, q[0], 0, q[1]), l = Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H) / 2 || 1, k = Math.max(1, 52 / l); /* never on a small piece itself */ at(this.knob, p.x + (q[0] - p.x) * k, 0, p.y + (q[1] - p.y) * k); } else this.knob.hidden = true;
    const m = this.mark(), w = m && s.ws[m.k === 'open' ? (s.room.openings.find(o => o.id === m.id) || {}).wall : m.i]; if (!w || this.g && this.g.k !== 'wall' && this.g.k !== 'open') { this.grip.hidden = true; return; }
    const o = m.k === 'open' && s.room.openings.find(q => q.id === m.id), up = this.stands(w.i), c = onWall(w, o ? o.at + o.w / 2 : w.len / 2, up ? 3 : -5), y = up ? (o ? o.sill + o.h * (isWindow(o) ? 0.66 : 0.5) : this.gripY(w.i)) : 0, v = o ? w.t : w.n, a = project(M, c[0], y, c[1]), b = project(M, c[0] + v[0] * 20, y, c[1] + v[1] * 20), an = Math.round(Math.atan2(-(b[1] - a[1]) * H, (b[0] - a[0]) * W) / RAD + 90); at(this.grip, c[0], y, c[1], an);
    this.grip.classList.toggle('mv-go', !!this.g); const L = o ? t('mv_gripOpen') : t('mv_gripWall', { m: metres(w.len) }); if (this.grip.title !== L) { this.grip.title = L; this.grip.setAttribute('aria-label', L); } const K = t('turn'); if (this.knob.title !== K) { this.knob.title = K; this.knob.setAttribute('aria-label', K); }
  }
  /* arrow keys on the picture move the chosen piece as it is seen: up is away from you */
  key(e) { const k = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'], i = k.indexOf(e.key), s = this.s; if (!this.o.sel()) return false; if (i < 0) return this.o.key(e); const yaw = s.inTo ? s.me.yaw : -s.cam.yaw; return this.o.key(e, k[(i + Math.round(yaw / (Math.PI / 2)) % 4 + 4) % 4]); }
}

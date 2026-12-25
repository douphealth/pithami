/* The view for phones without 3D: the room from above, with the same colours, the same sun on the floor and the same lamps.
   It understands the same words as Stage: update, light, choose, before, wipe, small, stop. */
import { drawFlat } from './flat.js';
import { clean, bounds, inside, walls, toLocal, parts, FLAT, el } from './base.js';
export class PlanView {
  constructor(box, room, o = {}) {
    this.flat = true; this.box = box; this.o = o; this.room = clean(room); this.cv = el('canvas', 'x3-cv'); Object.assign(this.cv.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }); this.cv.setAttribute('role', 'img'); box.append(this.cv); this.ro = new ResizeObserver(() => this.touch()); this.ro.observe(box);
    this.cv.addEventListener('click', e => { const r = this.cv.getBoundingClientRect(), v = this.v; if (!v) return; const x = (e.clientX - r.left - v.ox) / v.s, y = (e.clientY - r.top - v.oy) / v.s, it = this.room.items.slice().sort((a, b) => FLAT(a.kind) - FLAT(b.kind) || b.h - a.h).find(i => parts(i).some(q => { const l = toLocal(q, x, y); return Math.abs(l[0]) < q.w / 2 && Math.abs(l[1]) < q.d / 2; })); if (it) { if (o.onPick) o.onPick(it.id); return; }
      const near = walls(this.room.poly).map(w => ({ i: w.i, d: Math.abs((x - w.a[0]) * w.n[0] + (y - w.a[1]) * w.n[1]), s: (x - w.a[0]) * w.t[0] + (y - w.a[1]) * w.t[1], l: w.len })).filter(q => q.d < 20 && q.s > 0 && q.s < q.l).sort((a, b) => a.d - b.d)[0]; if (near && o.onWall) o.onWall(near.i); else if (inside(this.room.poly, x, y) && o.onFloor) o.onFloor(); }); this.touch();
  }
  update(r) { this.room = clean(r); this.touch(); } light(o) { this.want = o; this.touch(); } choose(id) { this.hot = id; this.touch(); } before(r) { this.was = r ? clean(r) : null; this.touch(); }
  touch() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); if (this.o.onQuiet) this.o.onQuiet(); }); }
  /* where the plan lies: beside or above what lies in the lower left corner (corner = [width, height]), whichever leaves it larger */
  place(W, H) { const [cw, ch] = this.corner || [0, 0], b = bounds(this.room.poly), k = q => Math.min((q.w - 34) / (b[2] - b[0]), (q.h - 34) / (b[3] - b[1])), up = { x: 8, y: 6, w: W - 16, h: H - 12 - ch }, side = { x: 8 + cw, y: 6, w: W - 16 - cw, h: H - 12 }; return k(up) >= k(side) ? up : side; }
  draw() {
    const W = this.box.clientWidth, H = this.box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (W < 2 || H < 2) return; this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); const c = this.cv.getContext('2d'), at = { ...this.place(W, H), light: this.want, hot: this.hot }; c.scale(d, d); this.v = drawFlat(c, this.room, at);
    if (this.was && this.wipe > 0) { const b = bounds(this.room.poly), x = this.v.ox + b[0] * this.v.s + (b[2] - b[0]) * this.v.s * this.wipe; c.save(); c.beginPath(); c.rect(0, 0, x, H); c.clip(); c.clearRect(0, 0, x, H); drawFlat(c, { ...this.was, poly: this.room.poly }, at); c.restore(); c.fillStyle = '#FFCE1F'; c.fillRect(x - 2, 0, 4, H); }
  }
  small(o, w, h) { const cv = el('canvas', '', { width: w, height: h }), c = cv.getContext('2d'); drawFlat(c, this.room, { x: 2, y: 2, w: w - 4, h: h - 4, light: o, tapes: false }); return c.getImageData(0, 0, w, h); }
  stop() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.remove(); }
}

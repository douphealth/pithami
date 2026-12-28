/* The whole home in 3D, from above: each room has its own painter, all on one canvas. The walls are cut at 112 cm, so that one looks into every room; what hangs higher is left out.
     new Home(box, L, { calm, tap(room), frame(at) })   L = the rooms in their places (home-fit.js); frame gets a function that says where a point of the home is on the screen
     end()                                              gives the graphics chip back */
import { Painter } from './gl.js';
import { Stage } from './stage.js';
import { clean, bounds, inside, upOf, project, clamp, dist, el } from './base.js';
import { doors } from '../home-fit.js';

const TOP = 112, PASSES = 32, HOME = { yaw: -0.34, pitch: 0.98, zoom: 1 };
const low = (o, openings) => { const r = clean({ ...o.q, openings }); return { ...r, h: TOP, low: true, items: r.items.filter(i => upOf(i) < 90), openings: r.openings.filter(q => q.sill < TOP - 12) }; };
const moved = (M, x, z) => { const R = Float32Array.from(M); for (let i = 0; i < 4; i++) R[12 + i] += M[i] * x + M[8 + i] * z; return R; };

export class Home {
  constructor(box, L, o = {}) {
    this.box = box; this.o = o; this.L = L; this.calm = !!o.calm; this.alive = true; this.in = 0; this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.room = { h: TOP - 40 }; this.q = 1; this.drawn = 0; this.P = [];
    const cv = this.cv = el('canvas', 'x3-cv'), D = doors(L); Object.assign(cv.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none', outlineOffset: '-3px' }); cv.tabIndex = 0; cv.setAttribute('role', 'application'); box.append(cv);
    for (const [i, e] of L.entries()) { const r = low(e, D[i].deep), like = this.P[0], p = new Painter(cv, like ? { gl: like.gl, like, sky: true, keep: true } : { sky: true }); p.setItems(r.items, new Map(r.items.map(i => [i.id, { x: i.x, y: i.y, r: i.r, k: 1, lift: 0 }]))); p.setRoom(r); this.P.push(p); }
    const b = this.fr = bounds(L.flatMap(e => e.ws.map(w => w.a))); this.mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; this.cam = { ...HOME, pan: [0, 0] }; this.to = { ...HOME, pan: [0, 0] }; this.loop = this.loop.bind(this); this.off = []; this.fingers((t, n, f, x) => { t.addEventListener(n, f, x); this.off.push(() => t.removeEventListener(n, f, x)); }); this.ro = new ResizeObserver(() => this.touch()); this.ro.observe(box); this.touch();
  }
  /* one picture of all rooms. The soft shadows on the paper come first, so that none lies on a neighbour's floor */
  paint(o) {
    const gl = this.P[0].gl, { M, eye } = this.look(this.box.clientWidth, this.box.clientHeight), all = this.P.map((p, i) => { const [x, y] = this.L[i].at; return { p, M: moved(M, x, y), eye: [eye[0] - x, eye[1], eye[2] - y] }; }); this.M = M;
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb || null); gl.viewport(0, 0, o.w, o.h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); for (const a of all) a.p.ground(a.M); for (const a of all) a.p.draw({ ...o, M: a.M, eye: a.eye, clear: false, under: false });
  }
  loop(t) {
    this.raf = 0; const W = this.box.clientWidth, H = this.box.clientHeight; if (!this.alive || document.hidden || W < 2 || H < 2) return; const gap = this.last ? t - this.last : 16, k = this.calm ? 1 : 1 - Math.exp(-Math.min(50, gap) / 1000 * 11), c = this.cam, d = this.to; this.last = t; let go = false; for (const q of ['yaw', 'pitch', 'zoom']) { const e = d[q] - c[q]; if (Math.abs(e) > 0.0008) { c[q] += e * k; go = true; } else c[q] = d[q]; } for (const i of [0, 1]) { const e = d.pan[i] - c.pan[i]; if (Math.abs(e) > 0.3) { c.pan[i] += e * k; go = true; } }
    const next = () => { this.raf = requestAnimationFrame(this.loop); }, size = q => { const r = Math.min(2, devicePixelRatio || 1) * q, w = Math.max(2, Math.round(W * r)), h = Math.max(2, Math.round(H * r)); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } return { w, h }; };
    if (go || this.dirty || this.held && this.sharp === false) { const still = !go && !this.dirty; this.dirty = false; this.busy = (this.busy || 0) + 1; if (this.busy > 4 && !still) { this.gap = (this.gap || gap) * 0.8 + gap * 0.2; if (this.gap > 34 && this.q > 0.45) { this.q = Math.max(0.45, this.q * 0.82); this.gap = 24; } } this.sharp = !(go || this.held) || this.q === 1 || still; this.paint(size(this.sharp ? 1 : this.q)); this.drawn++; if (this.o.frame) this.o.frame((x, y, z = TOP) => { const p = project(this.M, x, z, y); return [(p[0] + 1) / 2 * W, (1 - p[1]) / 2 * H]; }); this.n = 0; this.wait = t; next(); return; }
    this.busy = 0; if (this.held) { next(); return; } if (!this.sharp) { this.sharp = true; this.paint(size(1)); this.drawn++; next(); return; } const a = this.P[0]; if (!this.n) { if (t - this.wait < 110) { next(); return; } if (!a.begin(this.cv.width, this.cv.height)) return; }
    this.paint({ fb: a.cur.fb, w: a.acc.w, h: a.acc.h, lin: 1, still: a.n }); this.n = a.sum(); if (this.n === 8 || this.n >= PASSES) { a.show(); this.drawn++; } if (this.n < PASSES) next();
  }
  which(p) { const f = this.floor(p); return f ? this.L.find(e => inside(e.big, f[0], f[1])) : null; }
  fingers(on) {
    const cv = this.cv, P = new Map(); let far = false, start = null, two = null; const pair = () => { const [a, b] = [...P.values()]; return { d: Math.max(20, dist(a, b)), a: Math.atan2(b[1] - a[1], b[0] - a[0]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }, b = this.fr, shift = (A, B) => { if (A && B) for (const i of [0, 1]) this.to.pan[i] = clamp(this.to.pan[i] + A[i] - B[i], (b[i] - b[i + 2]) / 2, (b[i + 2] - b[i]) / 2) * (this.to.zoom >= 1 ? 0 : 1); };
    on(cv, 'contextmenu', e => e.preventDefault()); on(cv, 'touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    on(cv, 'pointerdown', e => { if (e.button > 0) return; const p = this.at(e); P.set(e.pointerId, p); try { cv.setPointerCapture(e.pointerId); } catch { /* gone */ } if (P.size === 1) { far = false; start = p; } else { far = true; two = P.size === 2 ? pair() : null; } this.held = true; });
    on(cv, 'pointermove', e => { const o = P.get(e.pointerId), p = this.at(e); if (!o) { if (e.pointerType === 'mouse') { const w = this.which(p); cv.style.cursor = w ? 'pointer' : 'grab'; if (w !== this.over) { this.over = w; if (this.o.hover) this.o.hover(w ? w.r : null); } } return; } if (!far && dist(p, start) < 8) return; P.set(e.pointerId, p); if (P.size === 1) { if (!far) { far = true; return; } this.to.yaw -= (p[0] - o[0]) * 0.0075; this.to.pitch = clamp(this.to.pitch + (p[1] - o[1]) * 0.0055, 0.35, 1.5); this.touch(); return; } if (P.size !== 2 || !two) return; const q = pair(), A = this.floor(two.m); this.to.zoom = clamp(this.to.zoom * two.d / q.d, 0.3, 1.4); this.to.yaw += ((q.a - two.a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; Object.assign(this.cam, { yaw: this.to.yaw, zoom: this.to.zoom }); shift(A, this.floor(q.m)); this.cam.pan = this.to.pan.slice(); two = q; this.touch(); });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); two = P.size === 2 ? pair() : null; if (P.size) return; this.held = false; this.touch(); if (far || e.type === 'pointercancel') return; const w = this.which(this.at(e)); if (w && this.o.tap) this.o.tap(w.r); }; on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
    on(cv, 'wheel', e => { e.preventDefault(); const p = this.at(e), A = this.floor(p, this.to); this.to.zoom = clamp(this.to.zoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.3, 1.4); if (this.to.zoom >= 1) this.to.pan = [0, 0]; else shift(A, this.floor(p, this.to)); this.touch(); }, { passive: false });
    on(cv, 'keydown', e => { const s = { ArrowLeft: [0.16, 0], ArrowRight: [-0.16, 0], ArrowUp: [0, 0.09], ArrowDown: [0, -0.09] }[e.key], z = { '+': 0.88, '=': 0.88, '-': 1.14 }[e.key]; if (s) { this.to.yaw += s[0]; this.to.pitch = clamp(this.to.pitch + s[1], 0.35, 1.5); } else if (z) this.to.zoom = clamp(this.to.zoom * z, 0.3, 1.4); else return; e.preventDefault(); this.touch(); });
    on(cv, 'webglcontextlost', e => { e.preventDefault(); this.end(); if (this.o.lost) this.o.lost(); }); on(document, 'visibilitychange', () => { if (!document.hidden) this.touch(); });
  }
  end() { if (!this.alive) return; this.alive = false; cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.ro.disconnect(); this.P[0].end(); this.cv.remove(); }
}
for (const k of ['fit', 'look', 'at', 'ray', 'floor', 'touch']) Home.prototype[k] = Stage.prototype[k]; // the camera of the single room

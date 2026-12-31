/* The painter: draws a room or single pieces with WebGL 1. Knows nothing about fingers, cameras or time. */
import { mark } from '../units.js';
import { VS, FS, SVS, SFS, QVS, QFS, BFS } from './shaders.js';
import { furniture, meshKey } from './shapes.js';
import { roomMeshes, decorate } from './room.js';
import { slots, floorOf, styleOf, wallColour, mainSlot, lin } from './style.js';
import { moment, lampsOf, Glow } from './light.js';
import { RAD, clamp, lerp, bounds, corners, inside, parts, chairs, onWall, isWindow, FLAT, isRug, roleOf, upOf, mul, persp, look, FONT, TAPE, INK, el } from './base.js';
import { S } from './mesh.js';
/* evenly spread numbers for moved lights and moved dots */
const spread = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const V0 = [0, 0, 0];

export class Painter { // o.bare: single pieces of exact size, no room; o.open: whole pieces, no room; o.sky: the day comes from above, not through the windows; o.like: another painter of the same canvas
  get empty() { return this.o.bare || this.o.open; }
  constructor(cv, o = {}) {
    const gl = o.gl || cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'default', ...(o.context || {}) }); if (!gl || gl.isContextLost()) throw new Error('no-webgl');
    this.gl = gl; this.cv = cv; this.o = o; this.items = []; this.pose = new Map(); this.low = !!o.low; this.want = { free: true }; this.build();
  }
  build() { // all that lives on the graphics chip; called again after it was lost
    const gl = this.gl, prog = this.prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } for (const [i, n] of [[0, 'p'], [1, 'n'], [1, 't'], [2, 's']]) gl.bindAttribLocation(p, i, n); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('link: ' + gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }; };
    this.mesh = new Map(); this.stamp = 0; this.acc = null; this.carpet = this.L1 = this.L2 = this.spot = null; this.now = this.was = null; const q = this.o.like; if (q) { for (const k of ['main', 'dark', 'flat', 'pattern', 'tapeTex', 'floors', 'quad', 'aniso', 'deep', 'maxTex', 's2', 'grain']) this[k] = q[k]; this.s1 = this.target(q.s1.w, q.s1.w); this.shade = gl.createTexture(); return; } // one more room on the same canvas: what is no room's own is shared
    this.main = prog(VS, (this.low ? '#define LOW\n' : '') + FS); this.dark = prog(SVS, SFS); this.flat = prog(QVS, QFS); this.tapeTex = new Map(); this.floors = new Map(); this.quad = gl.createBuffer(); this.pattern = prog('attribute vec3 p;void main(){gl_Position=vec4(p,1.);}', BFS);
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.deep = gl.getExtension('OES_texture_half_float'); gl.getExtension('EXT_color_buffer_half_float'); this.maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 2048);
    if (this.deep) { const t = this.target(4, 4, true); if (!t.ok) this.deep = null; this.drop(t); } if (this.o.plain) this.deep = null;
    const n = this.o.shadow || 1024; this.s1 = this.target(n, n); this.s2 = this.target(n, n); this.shade = gl.createTexture(); this.grain = this.bake(9, 512); if (this.room) { const b = this.old; this.setRoom(this.room, true); this.before(b); }
  }
  /* a weak phone: the same picture with fewer looks at the shadows */
  simple() { if (this.low) return; this.low = true; this.gl.deleteProgram(this.main.p); this.main = this.prog(VS, '#define LOW\n' + FS); this.stale = true; }
  /* a picture to draw into */
  target(w, h, deep) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer(), z = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, deep ? this.deep.HALF_FLOAT_OES : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { tex, fb, z, w, h, ok };
  }
  drop(t) { if (!t) return; const gl = this.gl; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); gl.deleteRenderbuffer(t.z); }
  bake(k, n) { // a repeating pattern, painted once
    const gl = this.gl, t = this.target(n, n); gl.useProgram(this.pattern.p); gl.uniform1f(this.pattern.u('k'), k); gl.uniform1f(this.pattern.u('z'), n); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.DYNAMIC_DRAW); this.attrs(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(t.fb); gl.deleteRenderbuffer(t.z);
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, a, b); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t.tex;
  }
  attrs(n) { const gl = this.gl; for (let i = 0; i < 3; i++) if (i < n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i); }

  /* ---- shapes ---- */
  upload(key, make) {
    let g = this.mesh.get(key); if (g) { g.used = this.stamp; return g; } const gl = this.gl, m = make(), n = m.verts, a = new ArrayBuffer(n * 16), f = new Float32Array(a), b = new Int8Array(a), c = new Uint8Array(a);
    for (let k = 0; k < n; k++) { for (let i = 0; i < 3; i++) { f[k * 4 + i] = m.p[3 * k + i]; b[k * 16 + 12 + i] = Math.round(clamp(m.n[3 * k + i], -1, 1) * 127); } c[k * 16 + 15] = m.s[k]; }
    const v = gl.createBuffer(), x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); g = { v, x, n: m.count, used: this.stamp, clear: m.s.includes(S.glass) }; this.mesh.set(key, g); return g;
  }
  forget(test) { for (const [k, g] of this.mesh) if (test(k, g)) { this.gl.deleteBuffer(g.v); this.gl.deleteBuffer(g.x); this.mesh.delete(k); } }
  bind(g, all) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, g.v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0); if (all) { gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 12); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 16, 15); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.x); }
  put(u, x = 0, y = 0, z = 0, r = 0, k = 1) { this.gl.uniform4f(u('T'), x, y, z, 0); this.gl.uniform4f(u('Q'), Math.cos(r * RAD), Math.sin(r * RAD), k, 0); }

  /* ---- what there is to draw ---- */
  /* quick = something is in the hand: the soft light of the walls stays as it was until the next full call */
  setRoom(room, again, quick) {
    const key = JSON.stringify([room.poly, room.h, room.openings, room.fixed]), dk = this.empty ? '' : JSON.stringify([room.items.filter(i => i.h > 40 || i.kind === 'sofa').map(i => [i.kind, i.x, i.y, i.r, i.w, i.d]), room.type]); this.room = room; this.bb = bounds(room.poly);
    if (again || key + dk !== this.roomKey) { this.roomKey = key + dk; this.forget(k => k[0] === '#'); this.deco = this.empty || room.low ? null : decorate(room); this.shell = this.empty ? null : roomMeshes(room, this.deco); if (this.shell) { for (const k of ['floor', 'ceil', 'base', 'hall']) if (this.shell[k]) this.upload('#' + k, () => this.shell[k]); this.shell.walls.forEach((w, i) => { this.upload('#w' + i, () => w.mesh); this.upload('#e' + i, () => w.edge); if (w.glass) this.upload('#g' + i, () => w.glass); if (w.post) this.upload('#p' + i, () => w.post); }); } this.outer = null; if (this.soft && !again) this.gl.deleteTexture(this.soft); this.soft = null; }
    if (again || key !== this.shapeKey) { this.shapeKey = key; this.glow = null; }
    const ws = this.ws = room.poly.map((a, i) => { const b = room.poly[(i + 1) % room.poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { a, b, len: l, t, n: [-t[1], t[0]] }; });
    this.win = (this.o.sky ? [] : room.openings).filter(isWindow).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 3).map(o => { const w = ws[o.wall], c = onWall(w, o.at + o.w / 2, -6); return { c: [c[0], o.sill + o.h / 2, c[1]], w: o.w / 2 - 6, h: o.h / 2 - 5, n: w.n, t: w.t }; });
    const old = quick && this.now && this.now.glow ? this.now : null; if (!old) this.toss(this.now); this.now = this.skin(room, this.items); this.setLight(this.want); if (old) { Object.assign(this.now, { glow: old.glow, mean: old.mean, hue: old.hue }); this.lit = true; }
  }
  /* another look of the same room, to be shown beside the present one (see wipe in draw) */
  before(room) { this.toss(this.was); this.old = room || null; this.was = room ? this.skin({ ...this.room, style: room.style, floor: room.floor, look: room.look, wall: room.wall }, room.items) : null; this.lit = false; }
  /* all colours of one look, ready for the shader */
  skin(room, items) {
    const st = styleOf(room), fk = floorOf(room)[1], A = this.deco ? this.deco.accent : -1, q = { col: slots(room), st, fk, W: this.ws.map((w, i) => lin(wallColour(room, i, A, st))), it: null, floor: null, glow: null }; q.paint = items => { q.it = new Map(items.map(i => [i.id, i.c || i.col]).filter(([, c]) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).map(([id, c]) => [id, lin(c)])); }; q.paint(items);
    if (!this.empty) { if (!this.floors.has(fk)) this.floors.set(fk, this.bake(fk, 1024)); q.floor = this.floors.get(fk); } return q;
  }
  toss(q) { if (q && q.glow) { this.gl.deleteTexture(q.glow); q.glow = null; } }
  /* the light of a moment. o: { free: true } a friendly day; or { alt: height of the sun, dir: the way to it, lamps: 0 to 1 } */
  setLight(o) {
    this.want = o; const w = this.win[0], none = !w && !this.empty; this.mood = moment({ ...o, lamps: o.free ? (none && !this.o.sky ? 0.32 : 0) : o.lamps }); this.lamps = this.empty ? [] : lampsOf(this.room, this.items.length ? this.items : this.room.items).slice(0, 4);
    /* nobody asked for an hour: the sun looks in through the largest window; without one it comes from above, over the walls */
    if (o.free) { const a = w ? Math.atan2(w.n[1], w.n[0]) + 0.5 : 0.95, e = w ? 0.62 : 0.98; this.sun = [-Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)]; this.lid = !!w; } else { this.sun = o.dir || [0, -1, 0]; this.lid = true; }
    this.shine = this.sun[1] > 0.012 && this.mood.sun[0] > 0.01; const from = [...(this.mood.sky[1] > 0.06 ? this.win.map((q, i) => ['w', i]) : []), ...(this.mood.lamps > 0.02 ? this.lamps.map((q, i) => ['l', i]) : [])]; this.seq = from.length ? from.flatMap(q => [['d', 0], q]) : [['d', 0]]; this.lit = false; this.recast = true;
  }
  get cycle() { return this.seq.length; } // so many passes show every light once
  /* the light that the walls pass on, for the present look and the one before */
  bounce() {
    this.lit = true; if (this.empty) return; const gl = this.gl; if (!this.glow) this.glow = new Glow(this.room);
    for (const q of [this.now, this.was]) { if (!q) continue; const px = this.glow.light(q.col, i => q.W[i], this.mood, this.lid && this.shine ? this.sun : null, this.lamps, this.items); if (!q.glow) q.glow = gl.createTexture(); q.mean = this.glow.mean; q.hue = this.glow.hue; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.glow); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 48, 24, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  }
  /* items with the place where each is drawn: Map id → { x, y, r, k size, lift } */
  setItems(items, pose) { if (items !== this.items) { this.items = items; if (this.now) { this.now.paint(items); this.setLight(this.want); } } this.pose = pose; this.stale = true; }
  list() { const L = []; for (const it of this.items) { const p = this.pose.get(it.id); if (p && p.k > 0.01) L.push({ it, p, g: this.upload(meshKey(it, this.o.bare), () => furniture(it, this.o.bare)) }); } return L; }
  slot(it) { if (!this.slotOf) this.slotOf = new Map(); let s = this.slotOf.get(it.kind); if (s === undefined) this.slotOf.set(it.kind, s = mainSlot(furniture(it, true))); return s; }

  /* how covered the floor is, and how high the cover: contact shade */
  contact() {
    const gl = this.gl, g = 5, b = this.bb, m = 45, x0 = b[0] - m, y0 = b[1] - m, w = Math.min(256, Math.ceil((b[2] - b[0] + 2 * m) / g)), h = Math.min(256, Math.ceil((b[3] - b[1] + 2 * m) / g)), A = new Float32Array(w * h), B = new Float32Array(w * h);
    if (!this.outer || this.outer.length !== w * h) { this.outer = new Uint8Array(w * h); if (!this.empty) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.outer[j * w + i] = inside(this.room.poly, x0 + (i + 0.5) * g, y0 + (j + 0.5) * g) ? 0 : 1; }
    const D = (q, z) => { const C = corners(q), k = bounds(C), c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD); for (let j = Math.max(0, Math.floor((k[1] - y0) / g)); j <= Math.min(h - 1, (k[3] - y0) / g); j++) for (let i = Math.max(0, Math.floor((k[0] - x0) / g)); i <= Math.min(w - 1, (k[2] - x0) / g); i++) { const dx = x0 + (i + 0.5) * g - q.x, dy = y0 + (j + 0.5) * g - q.y; if (Math.abs(dx * c + dy * s) <= q.w / 2 && Math.abs(-dx * s + dy * c) <= q.d / 2 && B[j * w + i] < z) { A[j * w + i] = 1; B[j * w + i] = z; } } };
    for (const it of this.items) { const p = this.pose.get(it.id); if (!p || p.k < 0.5 || FLAT(it.kind) || it.kind === 'lamp' || p.lift > 30 || upOf(it) > 30) continue; const thin = ['table', 'desk', 'seat'].includes(roleOf(it)) || it.kind === 'console', q = { ...it, x: p.x, y: p.y, r: p.r }; for (const e of parts(q)) D(thin ? { ...e, w: e.w * 0.8, d: e.d * 0.8 } : e, thin ? 34 : it.h * 0.9); if (it.seats && !this.o.bare) for (const c of chairs(it)) { const a = p.r * RAD; D({ x: p.x + c.x * Math.cos(a) - c.y * Math.sin(a), y: p.y + c.x * Math.sin(a) + c.y * Math.cos(a), w: 34, d: 34, r: p.r + c.r }, 38); } }
    for (let i = 0; i < A.length; i++) { if (this.outer[i]) { A[i] = 0.5; B[i] = 200; } B[i] *= A[i]; } const t = new Float32Array(w * h), blur = (X, r) => { for (let j = 0; j < h; j++) { let s = 0; const o = j * w; for (let i = -r; i <= r; i++) s += X[o + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { t[o + i] = s / (2 * r + 1); s += X[o + Math.min(w - 1, i + r + 1)] - X[o + Math.max(0, i - r)]; } } for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, h - 1) * w + i]; for (let j = 0; j < h; j++) { X[j * w + i] = s / (2 * r + 1); s += t[Math.min(h - 1, j + r + 1) * w + i] - t[Math.max(0, j - r) * w + i]; } } }; for (const r of [1, 2, 1]) { blur(A, r); blur(B, r); }
    const u = new Uint8Array(w * h * 2); for (let i = 0; i < A.length; i++) { u[2 * i] = clamp(A[i], 0, 1) * 255; u[2 * i + 1] = clamp(B[i] / 250, 0, 1) * 255; } gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.bindTexture(gl.TEXTURE_2D, this.shade); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, w, h, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, u); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.aR = [x0, y0, w * g, h * g];
  }

  /* what a light sees. dir = light far away; else pos + axis = light at a spot. own = the lamp that must not stand in its own light */
  cast(t, L, light, lid) {
    const gl = this.gl, b = this.bb, H = this.room.h, c = [(b[0] + b[2]) / 2, H / 2, (b[1] + b[3]) / 2], R = Math.hypot(b[2] - b[0], b[3] - b[1], H) / 2 + 30; let M, Z;
    if (light.dir) { const d = light.dir, e = c.map((v, i) => v + d[i] * R * 1.5), V = look(e, c, Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0]), k = 1 / (3 * R); M = mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 * k, 0, 0, 0, -1, 1]), V); Z = [-d[0] * k, -d[1] * k, -d[2] * k, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) * k]; }
    else { const e = light.pos, a = light.axis, k = 1 / (2.2 * R); M = mul(persp(2.62, 1, 5, 2.2 * R), look(e, e.map((v, i) => v + a[i]), Math.abs(a[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0])); Z = [a[0] * k, a[1] * k, a[2] * k, -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]) * k]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const u = this.dark.u; gl.useProgram(this.dark.p); gl.uniformMatrix4fv(u('M'), false, M); gl.uniform4fv(u('Z'), Z); this.attrs(1);
    const go = g => { this.bind(g); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); }; this.put(u); if (this.shell && !light.lamp && !light.bare) { if (lid) go(this.mesh.get('#ceil')); this.shell.walls.forEach((w, i) => { if (light.skip !== i) go(this.mesh.get('#w' + i)); }); } for (const o of L) { if (FLAT(o.it.kind) || light.lamp && Math.hypot(o.p.x - light.pos[0], o.p.y - light.pos[2]) < o.it.w / 2 && o.it.h > light.pos[1]) continue; this.put(u, o.p.x, o.p.lift || 0, o.p.y, o.p.r, o.p.k); go(o.g); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { M, Z };
  }

  /* one pass. o: M, eye, w, h (dots), fb, lin, still (number of the pass or -1), cut[] (1 = wall stands, 0 = gone, between = fading), roof (we stand inside), deep (0 above … 1 inside), hot, tapes, photo, clear, view [x, y],
     wipe (0 to 1: left of it the look from before()), under (false: without the soft shadow on the paper), bad (ids in red: they do not fit here), wall (number of the chosen one), stain ({ cv, x0, y0, w, h }: the green of plan.js on the floor) */
  draw(o) {
    const gl = this.gl, L = this.list(), i = o.still === undefined ? -1 : o.still, photo = !!o.photo, sun = this.sun, T = this.mood; this.stamp++; if (this.stale) this.contact(); if (!this.lit) this.bounce();
    /* lights of this pass */
    let d = sun; if (i >= 0) { const a = spread(i, 2) * 6.2832, r = Math.sqrt(spread(i, 3)) * 0.03; d = [sun[0] + Math.cos(a) * r, sun[1] + Math.sin(a) * r, sun[2] + Math.cos(a * 1.7) * r]; }
    if (photo || this.shine) { if (this.stale || this.recast || i >= 0 || !this.L1) this.L1 = this.cast(this.s1, L, { dir: photo ? [0.18, 0.96, 0.22] : d }, this.lid); } else if (!this.L1) this.L1 = this.cast(this.s1, [], { dir: [0, 1, 0.01] }); this.stale = this.recast = false;
    let L2 = [0, 0, 0, 0], win = -1, lamp = -1, gain = photo ? (o.photo.shadow || 1) : 1; const n = photo ? 1 : this.seq.length, dome = (v, far) => { L2 = [...v, 1]; this.L2 = this.cast(this.s2, L, { dir: v, bare: !photo }); if (!photo) gain = far; };
    if (i >= 0) {
      const j = Math.floor(i / n), [k, w] = photo ? ['d', 0] : this.seq[i % n], up = n === 1 ? i : j * (n / 2) + (i % n) / 2;
      if (k === 'd') { const a = spread(up, 2) * 6.2832 + 0.3, y = 0.36 + 0.64 * spread(up, 3), q = Math.sqrt(1 - y * y); dome([Math.cos(a) * q, y, Math.sin(a) * q], n === 1 ? 1 : 2); }
      else if (k === 'w') { win = w; const z = this.win[w], a = (spread(j, 2) * 2 - 1) * z.w, y = (spread(j, 3) * 2 - 1) * z.h, e = [z.c[0] + z.t[0] * a + z.n[0] * 9, z.c[1] + y, z.c[2] + z.t[1] * a + z.n[1] * 9], ax = [z.n[0] * 0.92, -0.39, z.n[1] * 0.92]; L2 = [...e, 2]; this.L2 = this.cast(this.s2, L, { pos: e, axis: ax, skip: this.ws.findIndex(q => q.n[0] === z.n[0] && q.n[1] === z.n[1] && q.t === z.t) }); }
      else { lamp = w; const z = this.lamps[w], a = spread(j, 2) * 6.2832, r = Math.sqrt(spread(j, 3)) * (z[4] ? 5 : 14), e = [z[0] + Math.cos(a) * r, z[1] + (z[4] ? 6 : 0), z[2] + Math.sin(a) * r]; L2 = [...e, 3]; this.L2 = this.cast(this.s2, L, { pos: e, axis: [0.001, -1, 0], lamp: true }); }
    }
    /* the picture */
    let M = o.M; if (i >= 0 && !o.steady) { M = Float32Array.from(M); const jx = (spread(i, 2) - 0.5) * 2 / o.w, jy = (spread(i, 3) - 0.5) * 2 / o.h; for (let c = 0; c < 4; c++) { M[c * 4] += jx * M[c * 4 + 3]; M[c * 4 + 1] += jy * M[c * 4 + 3]; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb || null); gl.viewport(o.x || 0, o.y || 0, o.w, o.h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); if (o.clear !== false) gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); const lt = o.lin ? 1 : 0, deep = o.deep === undefined ? (o.roof ? 1 : 0) : o.deep;
    if (!photo && !o.roof && o.under !== false) this.ground(M);
    gl.enable(gl.DEPTH_TEST); const u = this.main.u, W = (n, v) => gl.uniform1f(u(n), v), X = (n, v) => gl.uniform3fv(u(n), v); gl.useProgram(this.main.p); this.attrs(3); gl.uniformMatrix4fv(u('M'), false, M); X('E', o.eye); const w0 = photo ? o.photo.warm || [1, 1, 1] : [1, 1, 1], bright = photo ? o.photo.bright || 1 : 1, tint = v => v.map((q, k) => q * w0[k] * bright);
    X('sunD', sun[1] > 0 ? sun : [0, 1, 0]); X('sunC', photo || !this.shine ? V0 : this.lid ? T.sun : [0.95, 0.84, 0.66]); X('skyC', photo ? [1.62, 1.61, 1.57] : T.sky); X('amb', tint([0.46, 0.45, 0.44])); X('dome', photo ? tint([0.62, 0.6, 0.58]) : T.fill.map(v => v * lerp(this.lid ? 1 : 1.25, 0.16, deep))); X('laC', photo ? V0 : T.lamp); X('zen', T.zen); X('hor', T.hor); X('hi', V0); X('sz', V0); W('H', photo ? 0 : this.room.h); W('seed', i < 0 ? 0 : (i * 0.618) % 1); W('lin', lt); W('clip', 0); W('px', 0.12); W('mode', 0); W('gain', gain); W('fade', 1); W('inn', o.roof ? 1 : 0); gl.uniform4fv(u('L2'), L2);
    const wc = new Float32Array(12), wn = new Float32Array(12), la = new Float32Array(16), lw = [0, 0, 0, 0]; if (!photo) { this.win.forEach((w, k) => { wc.set([...w.c, w.w], k * 4); wn.set([w.n[0], w.n[1], w.h, i < 0 ? 1 : k === win ? n : 0], k * 4); }); if (T.lamps > 0.02) this.lamps.forEach((q, k) => { la.set([q[0], q[1], q[2], q[4] ? q[3] : -q[3]], k * 4); lw[k] = i < 0 ? 1 : k === lamp ? n : 0; }); } gl.uniform4fv(u('Wc'), wc); gl.uniform4fv(u('Wn'), wn); gl.uniform4fv(u('La'), la); gl.uniform4fv(u('Lw'), lw); gl.uniform4fv(u('aR'), this.aR); gl.uniformMatrix4fv(u('P1'), false, this.L1.M); gl.uniform4fv(u('Z1'), this.L1.Z); const l2 = this.L2 || this.L1; gl.uniformMatrix4fv(u('P2'), false, l2.M); gl.uniform4fv(u('Z2'), l2.Z); const B = this.bb; gl.uniform4f(u('gR'), B[0], B[1], B[2] - B[0], B[3] - B[1]);
    [['D', this.grain], ['A', this.shade], ['S1', this.s1.tex], ['S2', i < 0 ? this.s1.tex : this.s2.tex]].forEach(([n, t], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(n), k); }); gl.uniform1i(u('F'), 4); gl.uniform1i(u('G'), 5); gl.activeTexture(gl.TEXTURE0);
    const go = g => { this.bind(g, true); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); }, sides = this.was && o.wipe !== undefined && !photo ? [[this.was, 0, o.wipe], [this.now, o.wipe, 1]] : [[this.now, 0, 1]]; gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); if (sides.length > 1) gl.enable(gl.SCISSOR_TEST);
    const near = photo ? L : L.map(z => [z, (z.p.x - o.eye[0]) ** 2 + (z.p.y - o.eye[2]) ** 2 + (isRug(z.it) ? 1e8 : 0)]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
    for (const [q, x0, x1] of sides) {
      if (sides.length > 1) { const a = Math.round(x0 * o.w), b = Math.round(x1 * o.w); if (b - a < 1) continue; gl.scissor(a, 0, b - a, o.h); }
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, q.floor || this.grain); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, q.glow || this.grain); gl.activeTexture(gl.TEXTURE0); const col = c => gl.uniform4fv(u('C'), c), one = Float32Array.from(q.col), wall = k => { one.set(q.W[k], S.wall * 4); col(one); }; col(q.col); X('rugA', lin(q.st.accent)); X('rugB', lin(q.st.cushA)); W('rugP', q.st.rugP || 0); X('ex', photo ? [1.35, 1.35, 1.35] : this.eye(q, deep));
      const fk = q.fk, long = B[3] - B[1] > B[2] - B[0]; gl.uniform4f(u('fR'), ...(fk === 0 ? [1 / 320, 1 / 224] : fk === 1 ? [1 / 216, 1 / 216] : fk === 2 || fk === 3 ? [1 / 240, 1 / 240] : fk === 4 ? [1 / 120, 1 / 120] : [1 / 60, 1 / 60]), fk >= 2 && fk <= 4 ? 0.1 : 0.24, fk === 1 ? 2 : fk === 0 && long ? 1 : 0);
      /* pieces: the nearest first, so that hidden dots cost nothing; those with clear glass after the walls */
      const piece = z => { const c = q.it.get(z.it.id); if (c) { const s = this.slot(z.it), k = Float32Array.from(q.col); k.set(c, s * 4); if (s === S.wood) k.set(c, S.woodV * 4); col(k); } gl.uniform3f(u('sz'), z.it.w, z.it.h, z.it.d); const hi = o.bad && o.bad.has(z.it.id) ? [2.4, 0.12, 0.03] : o.hot === z.it.id ? [1, 0.62, 0.02] : null; if (hi) X('hi', hi); this.put(u, z.p.x, z.p.lift || 0, z.p.y, z.p.r, z.p.k); go(z.g); if (hi) X('hi', V0); if (c) col(q.col); };
      if (!photo) { for (const z of near) if (!z.g.clear) piece(z); X('sz', V0); }
      const fading = []; if (photo) { W('mode', 2); this.put(u); const b = this.aR, h = 0.2; if (!this.carpet) this.carpet = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.carpet); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([b[0], h, b[1], b[0], h, b[1] + b[3], b[0] + b[2], h, b[1] + b[3], b[0], h, b[1], b[0] + b[2], h, b[1] + b[3], b[0] + b[2], h, b[1]]), gl.DYNAMIC_DRAW); this.attrs(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.vertexAttrib3f(1, 0, 1, 0); gl.vertexAttrib1f(2, 0); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true); this.attrs(3); W('mode', 0); }
      else if (this.shell) { this.put(u); go(this.mesh.get('#floor')); go(this.mesh.get('#base')); if (o.roof) { go(this.mesh.get('#ceil')); const h = this.mesh.get('#hall'); if (h) { X('sunC', V0); go(h); X('sunC', !this.shine ? V0 : this.lid ? T.sun : [0.95, 0.84, 0.66]); } } const post = k => { const n = this.shell.walls.length, b = o.cut ? Math.min(o.cut[k], o.cut[(k + n - 1) % n]) : 1; if (this.shell.walls[k].post && b > 0.01) { W('fade', b); go(this.mesh.get('#p' + k)); W('fade', 1); } }; this.shell.walls.forEach((w, k) => { const c = o.cut ? o.cut[k] : 1, hi = o.wall === k; wall(k); post(k); if (hi) X('hi', [1, 0.62, 0.02]); go(this.mesh.get('#e' + k)); if (c >= 0.99) go(this.mesh.get('#w' + k)); if (hi) X('hi', V0); if (c < 0.01) return; if (c < 0.99) { fading.push([w, k, c]); return; } if (w.glass) go(this.mesh.get('#g' + k)); }); col(q.col); }
      if (photo) L.forEach(piece); else for (const z of near) if (z.g.clear) piece(z);
      if (fading.length) { this.put(u); X('sz', V0); for (const [w, k, c] of fading) { wall(k); W('fade', c); go(this.mesh.get('#w' + k)); if (w.glass) go(this.mesh.get('#g' + k)); } W('fade', 1); } X('sz', V0);
    }
    if (sides.length > 1) gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); if (o.stain) this.spill(M, o.stain, lt); if (o.tapes) { gl.depthMask(false); for (const t of o.tapes) { if (t.over) { gl.disable(gl.DEPTH_TEST); this.tape(M, o.eye, { ...t, alpha: 0.45 }, lt); gl.enable(gl.DEPTH_TEST); } this.tape(M, o.eye, t, lt); } gl.depthMask(true); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (this.mesh.size > 110) this.forget((k, g) => k[0] !== '#' && g.used < this.stamp - 40);
  }
  ground(M) { const b = this.bb, m = 95, e = Math.max(b[2] - b[0], b[3] - b[1]) + 2 * m; this.gl.disable(this.gl.DEPTH_TEST); this.strip(M, [[b[0] - m, -9, b[1] - m + 22], [b[0] - m + e, -9, b[1] - m + 22], [b[0] - m + e, -9, b[1] - m + 22 + e], [b[0] - m, -9, b[1] - m + 22 + e]], { k: 3, a: 0.34, tex: this.under(m, e) }); }
  /* how far the eye opens, and how it gets used to the colour of the light: wider in the evening, and inside a room with little light */
  eye(q, deep) { const s = this.mood.show, k = lerp(s * 2 * clamp(0.6 / (q.mean + 0.37), 0.55, 1.25) ** 0.7, s * clamp(0.95 / (q.mean + 0.03), 1.2, 6) ** 0.85, deep), w = lerp(0.3, 0.55, deep); return q.hue.map(v => k * v ** -w); }

  /* many passes, averaged. Returns the number of passes so far; show() puts the average on the canvas */
  begin(w, h) { if (!this.deep) return false; if (!this.acc || this.acc.w !== w || this.acc.h !== h) { if (this.acc) { this.drop(this.acc); this.drop(this.cur); } this.acc = this.target(w, h, true); this.cur = this.target(w, h, true); if (!this.acc.ok || !this.cur.ok) { this.drop(this.acc); this.drop(this.cur); this.acc = this.cur = this.deep = null; return false; } } this.n = 0; const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true; }
  more(o) { this.draw({ ...o, fb: this.cur.fb, w: this.acc.w, h: this.acc.h, lin: 1, still: this.n }); return this.sum(); }
  sum() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.fb); gl.viewport(0, 0, this.acc.w, this.acc.h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.screen(this.cur.tex, 3, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return ++this.n; }
  show(fb, a = 1) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fb || null); gl.viewport(0, 0, this.acc.w, this.acc.h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.screen(this.acc.tex, 2, a / this.n); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  screen(tex, k, a) { this.strip([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], [[-1, 1, 0], [1, 1, 0], [1, -1, 0], [-1, -1, 0]], { k, a, tex, up: 1, lin: 0 }); }
  strip(M, P, o) {
    const gl = this.gl, u = this.flat.u; gl.useProgram(this.flat.p); gl.uniformMatrix4fv(u('M'), false, M); gl.uniform1f(u('k'), o.k); gl.uniform1f(u('a'), o.a); gl.uniform1f(u('lin'), o.lin || 0); if (o.g) gl.uniform4fv(u('g'), o.g); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.tex || null); gl.uniform1i(u('X'), 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const U = o.up ? [[0, 1], [1, 1], [1, 0], [0, 0]] : [[0, 0], [1, 0], [1, 1], [0, 1]], D = new Float32Array(30); [0, 1, 2, 0, 2, 3].forEach((i, k) => D.set([...P[i], ...U[i]], k * 5)); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW); this.attrs(2); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  /* the soft shadow the whole room throws on the paper */
  under(m, e) { if (this.soft) return this.soft; const n = 256, c = el('canvas', '', { width: n, height: n }), x = c.getContext('2d'), k = n / e, b = this.bb, gl = this.gl; x.shadowColor = '#000'; x.shadowBlur = 74 * k; x.shadowOffsetX = 4 * n; x.beginPath(); this.room.poly.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((p[0] - b[0] + m) * k - 4 * n, (p[1] - b[1] + m) * k)); x.closePath(); x.fill(); const t = this.soft = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v); return t; }
  /* a tape lying at height y from a to b (plan points), always readable from where you look. t: a, b, cm, wide, y, alpha, small, text */
  tape(M, eye, t, lt) {
    if (t.P) return this.strip(M, t.P, { k: 0, a: 1, tex: this.tapeTexture(t.cm, t.small, t.wide, t.text), lin: lt }); let { a, b } = t; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3) return; let n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; if ((eye[0] - (a[0] + b[0]) / 2) * n[0] + (eye[2] - (a[1] + b[1]) / 2) * n[1] < 0) { [a, b] = [b, a]; n = [-n[0], -n[1]]; }
    const h = t.wide / 2, y = t.y || 0.6, p = (q, s) => [q[0] + n[0] * h * s, y, q[1] + n[1] * h * s]; this.strip(M, [p(a, -1), p(b, -1), p(b, 1), p(a, 1)], { k: 0, a: t.alpha === undefined ? 1 : t.alpha, tex: this.tapeTexture(t.cm, t.small, t.wide, t.text), lin: lt });
  }
  /* where the piece in the hand can stand, green on the floor */
  spill(M, s, lt) {
    const gl = this.gl; if (!this.spot || this.spot.cv !== s.cv) { if (this.spot) gl.deleteTexture(this.spot.tex); const tex = gl.createTexture(); this.spot = { cv: s.cv, tex }; gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
    const { x0, y0, w, h } = s, y = 1.3; gl.depthMask(false); this.strip(M, [[x0, y, y0], [x0 + w, y, y0], [x0 + w, y, y0 + h], [x0, y, y0 + h]], { k: 0, a: 0.34, tex: this.spot.tex, lin: lt }); gl.depthMask(true);
  }
  tapeTexture(cm, small, wide, text) {
    return this.paint(Math.round(cm * 10) + (small ? 's' : '') + (text || ''), () => tapeCanvas(cm, small, wide, text));
  }
  paint(key, make) {
    let t = this.tapeTex.get(key); if (t) return t; const gl = this.gl; t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, make()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); this.tapeTex.set(key, t); if (this.tapeTex.size > 40) { const k = this.tapeTex.keys().next().value; gl.deleteTexture(this.tapeTex.get(k)); this.tapeTex.delete(k); } return t;
  }
  /* what fill draws, as dots with the top row first */
  read(w, h, fill) { const gl = this.gl, t = this.target(w, h), a = new Uint8Array(w * h * 4), o = new Uint8ClampedArray(w * h * 4); fill(t.fb); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.drop(t); for (let y = 0; y < h; y++) { const s = (h - 1 - y) * w * 4, d = y * w * 4; for (let x = 0; x < w * 4; x += 4) { const k = a[s + x + 3], q = k ? 255 / k : 0; o[d + x] = a[s + x] * q; o[d + x + 1] = a[s + x + 1] * q; o[d + x + 2] = a[s + x + 2] * q; o[d + x + 3] = k; } } return new ImageData(o, w, h); }
  /* a finished picture on a canvas of w × h dots. o as in draw(). Averages many passes, or draws twice as large when it cannot */
  async still(o, w, h, passes = 40, limit = 6000) {
    const c = el('canvas', '', { width: w, height: h }), x = c.getContext('2d'), rest = () => new Promise(r => setTimeout(r, 0));
    if (this.begin(w, h)) { const nw = o.photo ? 1 : this.cycle, n = Math.max(1, Math.round(passes / nw)) * nw; const t0 = performance.now(); for (let i = 0; i < n; i++) { if (this.gl.isContextLost()) throw new Error('lost'); this.more(o); if (i % 4 === 3) await rest(); if (i > 6 && (i + 1) % nw === 0 && performance.now() - t0 > limit) break; } x.putImageData(this.read(w, h, fb => this.show(fb)), 0, 0); this.drop(this.acc); this.drop(this.cur); this.acc = this.cur = null; return c; }
    const k = Math.min(2, this.maxTex / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), b = el('canvas', '', { width: W, height: H }); b.getContext('2d').putImageData(this.read(W, H, fb => this.draw({ ...o, fb, w: W, h: H })), 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); return c;
  }
  /* give everything back to the phone */
  end() { const gl = this.gl; this.room = null; const x = !this.o.keep && gl.getExtension('WEBGL_lose_context'); if (x && !gl.isContextLost()) x.loseContext(); }
}

/* a real measuring tape: one mark a centimetre, a number every ten. Sizes are powers of two for WebGL 1. */
export function tapeCanvas(cm, small, wide = 20, text) {
  const H = small ? 128 : 64, ideal = cm / wide * H, W = Math.max(128, Math.min(2048, 2 ** Math.round(Math.log2(ideal)))), q = W / ideal, c = el('canvas', '', { width: W, height: H }), x = c.getContext('2d'), s = ideal / cm; x.scale(q, 1); x.fillStyle = TAPE; x.fillRect(0, 0, ideal, H); x.fillStyle = INK; const t = text || mark(cm), big = small ? 0.78 : 0.86; let f = H * big; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${f}px ${FONT}`; let m = x.measureText(t).width; if (m > ideal * 0.8) { f *= ideal * 0.8 / m; x.font = `600 ${f}px ${FONT}`; m = x.measureText(t).width; }
  const k = m / 2 + H * 0.24; for (let i = 1; i < cm; i++) { if (s < 1.6 && i % 5 || Math.abs(i * s - ideal / 2) < k) continue; const h = H * (i % 10 === 0 ? 0.42 : i % 5 === 0 ? 0.3 : 0.17), w = Math.max(0.8, (i % 10 ? 0.16 : 0.3) * s); x.fillRect(i * s - w / 2, 0, w, h); if (small && i % 10 === 0) x.fillRect(i * s - w / 2, H - h * 0.5, w, h * 0.5); }
  if (!small && !text) { x.font = `600 ${H * 0.4}px ${FONT}`; for (let i = 20; i < cm - 8; i += 20) if (Math.abs(i * s - ideal / 2) > k + H * 0.5) x.fillText(String(i), i * s, H * 0.72); } x.font = `600 ${f}px ${FONT}`; x.fillText(t, ideal / 2, H * 0.54); x.fillRect(0, 0, Math.max(1.5, s * 0.4), H); x.fillRect(ideal - Math.max(1.5, s * 0.4), 0, Math.max(1.5, s * 0.4), H); return c;
}

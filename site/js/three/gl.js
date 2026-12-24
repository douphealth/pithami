/* The painter: draws a room or single pieces with WebGL 1. Knows nothing about fingers, cameras or time. */
import { VS, FS, SVS, SFS, QVS, QFS, BFS } from './shaders.js';
import { furniture, meshKey } from './shapes.js';
import { roomMeshes, decorate } from './room.js';
import { slots, floorOf, styleOf, lin } from './style.js';
import { RAD, clamp, bounds, corners, inside, parts, chairs, onWall, isWindow, FLAT, mul, persp, look, FONT, TAPE, INK, el } from './base.js';
import { S } from './mesh.js';

/* evenly spread numbers for moved lights and moved dots */
const spread = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const V0 = [0, 0, 0];

export class Painter { // o.bare: single pieces of exact size, no room; o.open: whole pieces, no room
  get empty() { return this.o.bare || this.o.open; }
  constructor(cv, o = {}) {
    const gl = o.gl || cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'default', ...(o.context || {}) }); if (!gl || gl.isContextLost()) throw new Error('no-webgl');
    this.gl = gl; this.cv = cv; this.o = o; this.items = []; this.pose = new Map(); this.build();
  }
  build() { // all that lives on the graphics chip; called again after it was lost
    const gl = this.gl, prog = this.prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } for (const [i, n] of [[0, 'p'], [1, 'n'], [1, 't'], [2, 's']]) gl.bindAttribLocation(p, i, n); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('link: ' + gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }; };
    this.main = prog(VS, FS); this.dark = prog(SVS, SFS); this.flat = prog(QVS, QFS); this.mesh = new Map(); this.stamp = 0; this.tapeTex = new Map(); this.floorKey = null; this.acc = null; this.quad = gl.createBuffer(); this.carpet = this.ftex = this.L1 = this.L2 = null; this.pattern = prog('attribute vec3 p;void main(){gl_Position=vec4(p,1.);}', BFS);
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.deep = gl.getExtension('OES_texture_half_float'); gl.getExtension('EXT_color_buffer_half_float'); this.maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 2048);
    if (this.deep) { const t = this.target(4, 4, true); if (!t.ok) this.deep = null; this.drop(t); } if (this.o.plain) this.deep = null;
    const n = this.o.shadow || 1024; this.s1 = this.target(n, n); this.s2 = this.target(n, n); this.shade = gl.createTexture(); this.grain = this.bake(9, 512); if (this.room) this.setRoom(this.room, true);
  }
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
    const v = gl.createBuffer(), x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); g = { v, x, n: m.count, used: this.stamp }; this.mesh.set(key, g); return g;
  }
  forget(test) { for (const [k, g] of this.mesh) if (test(k, g)) { this.gl.deleteBuffer(g.v); this.gl.deleteBuffer(g.x); this.mesh.delete(k); } }
  bind(g, all) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, g.v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0); if (all) { gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 12); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 16, 15); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.x); }
  put(u, x = 0, y = 0, z = 0, r = 0, k = 1) { this.gl.uniform4f(u('T'), x, y, z, 0); this.gl.uniform4f(u('Q'), Math.cos(r * RAD), Math.sin(r * RAD), k, 0); }

  /* ---- what there is to draw ---- */
  setRoom(room, again) {
    const key = JSON.stringify([room.poly, room.h, room.openings]), dk = this.empty ? '' : JSON.stringify([room.items.filter(i => i.h > 40 || i.kind === 'sofa').map(i => [i.kind, i.x, i.y, i.r, i.w, i.d]), room.type]); this.room = room; this.bb = bounds(room.poly);
    if (again || key + dk !== this.roomKey) { this.roomKey = key + dk; this.forget(k => k[0] === '#'); this.deco = this.empty ? null : decorate(room); this.shell = this.empty ? null : roomMeshes(room, this.deco); if (this.shell) { for (const k of ['floor', 'ceil', 'base']) this.upload('#' + k, () => this.shell[k]); this.shell.walls.forEach((w, i) => { this.upload('#w' + i, () => w.mesh); if (w.glass) this.upload('#g' + i, () => w.glass); }); } this.outer = null; if (this.soft && !again) this.gl.deleteTexture(this.soft); this.soft = null; }
    const ws = this.ws = room.poly.map((a, i) => { const b = room.poly[(i + 1) % room.poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { a, b, len: l, t, n: [-t[1], t[0]] }; });
    this.win = room.openings.filter(isWindow).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 3).map(o => { const w = ws[o.wall], c = onWall(w, o.at + o.w / 2, -6); return { c: [c[0], o.sill + o.h / 2, c[1]], w: o.w / 2 - 6, h: o.h / 2 - 5, n: w.n, t: w.t }; });
    /* the sun looks in through the largest window; without one it comes from above, over the walls */
    const m = this.win[0], a = m ? Math.atan2(m.n[1], m.n[0]) + 0.5 : 0.95, el = m ? 0.62 : 0.98; this.sun = [-Math.cos(a) * Math.cos(el), Math.sin(el), -Math.sin(a) * Math.cos(el)]; this.lid = !!m;
    this.col = slots(room); this.st = styleOf(room); const f = floorOf(room)[1]; if (this.floorKey !== f || again) { this.floorKey = f; if (this.ftex) this.gl.deleteTexture(this.ftex); this.ftex = this.bake(f, 1024); } this.fk = f; this.stale = true;
  }
  /* items with the place where each is drawn: Map id → { x, y, r, k size, lift } */
  setItems(items, pose) { this.items = items; this.pose = pose; this.stale = true; }
  list() { const L = []; for (const it of this.items) { const p = this.pose.get(it.id); if (p && p.k > 0.01) L.push({ it, p, g: this.upload(meshKey(it, this.o.bare), () => furniture(it, this.o.bare)) }); } return L; }

  /* how covered the floor is, and how high the cover: contact shade */
  contact() {
    const gl = this.gl, g = 5, b = this.bb, m = 45, x0 = b[0] - m, y0 = b[1] - m, w = Math.min(256, Math.ceil((b[2] - b[0] + 2 * m) / g)), h = Math.min(256, Math.ceil((b[3] - b[1] + 2 * m) / g)), A = new Float32Array(w * h), B = new Float32Array(w * h);
    if (!this.outer || this.outer.length !== w * h) { this.outer = new Uint8Array(w * h); if (!this.empty) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.outer[j * w + i] = inside(this.room.poly, x0 + (i + 0.5) * g, y0 + (j + 0.5) * g) ? 0 : 1; }
    const D = (q, z) => { const C = corners(q), k = bounds(C), c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD); for (let j = Math.max(0, Math.floor((k[1] - y0) / g)); j <= Math.min(h - 1, (k[3] - y0) / g); j++) for (let i = Math.max(0, Math.floor((k[0] - x0) / g)); i <= Math.min(w - 1, (k[2] - x0) / g); i++) { const dx = x0 + (i + 0.5) * g - q.x, dy = y0 + (j + 0.5) * g - q.y; if (Math.abs(dx * c + dy * s) <= q.w / 2 && Math.abs(-dx * s + dy * c) <= q.d / 2 && B[j * w + i] < z) { A[j * w + i] = 1; B[j * w + i] = z; } } };
    for (const it of this.items) { const p = this.pose.get(it.id); if (!p || p.k < 0.5 || FLAT(it.kind) || it.kind === 'lamp' || p.lift > 30) continue; const thin = it.kind === 'dining' || it.kind === 'round' || it.kind === 'desk' || it.kind === 'console' || it.kind === 'chair', q = { ...it, x: p.x, y: p.y, r: p.r }; for (const e of parts(q)) D(thin ? { ...e, w: e.w * 0.8, d: e.d * 0.8 } : e, thin ? 34 : it.h * 0.9); if (it.seats && !this.o.bare) for (const c of chairs(it)) { const a = p.r * RAD; D({ x: p.x + c.x * Math.cos(a) - c.y * Math.sin(a), y: p.y + c.x * Math.sin(a) + c.y * Math.cos(a), w: 34, d: 34, r: p.r + c.r }, 38); } }
    for (let i = 0; i < A.length; i++) { if (this.outer[i]) { A[i] = 0.5; B[i] = 200; } B[i] *= A[i]; } const t = new Float32Array(w * h), blur = (X, r) => { for (let j = 0; j < h; j++) { let s = 0; const o = j * w; for (let i = -r; i <= r; i++) s += X[o + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { t[o + i] = s / (2 * r + 1); s += X[o + Math.min(w - 1, i + r + 1)] - X[o + Math.max(0, i - r)]; } } for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, h - 1) * w + i]; for (let j = 0; j < h; j++) { X[j * w + i] = s / (2 * r + 1); s += t[Math.min(h - 1, j + r + 1) * w + i] - t[Math.max(0, j - r) * w + i]; } } }; for (const r of [1, 2, 1]) { blur(A, r); blur(B, r); }
    const u = new Uint8Array(w * h * 2); for (let i = 0; i < A.length; i++) { u[2 * i] = clamp(A[i], 0, 1) * 255; u[2 * i + 1] = clamp(B[i] / 250, 0, 1) * 255; } gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.bindTexture(gl.TEXTURE_2D, this.shade); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, w, h, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, u); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.aR = [x0, y0, w * g, h * g];
  }

  /* what a light sees. dir = light far away; else pos + axis = light at a spot */
  cast(t, L, light, lid) {
    const gl = this.gl, b = this.bb, H = this.room.h, c = [(b[0] + b[2]) / 2, H / 2, (b[1] + b[3]) / 2], R = Math.hypot(b[2] - b[0], b[3] - b[1], H) / 2 + 30; let M, Z;
    if (light.dir) { const d = light.dir, e = c.map((v, i) => v + d[i] * R * 1.5), V = look(e, c, Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0]), k = 1 / (3 * R); M = mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 * k, 0, 0, 0, -1, 1]), V); Z = [-d[0] * k, -d[1] * k, -d[2] * k, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) * k]; }
    else { const e = light.pos, a = light.axis, k = 1 / (2.2 * R); M = mul(persp(2.62, 1, 5, 2.2 * R), look(e, e.map((v, i) => v + a[i]))); Z = [a[0] * k, a[1] * k, a[2] * k, -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]) * k]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const u = this.dark.u; gl.useProgram(this.dark.p); gl.uniformMatrix4fv(u('M'), false, M); gl.uniform4fv(u('Z'), Z); this.attrs(1);
    const go = g => { this.bind(g); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); }; this.put(u); if (this.shell) { if (lid) go(this.mesh.get('#ceil')); this.shell.walls.forEach((w, i) => { if (light.skip !== i) go(this.mesh.get('#w' + i)); }); } for (const o of L) { if (FLAT(o.it.kind)) continue; this.put(u, o.p.x, o.p.lift || 0, o.p.y, o.p.r, o.p.k); go(o.g); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { M, Z };
  }

  /* one pass. o: M, eye, w, h (dots), fb, lin, still (number of the pass or -1), cut[] (1 = wall stands, 0 = gone), roof, hot, tapes, photo, clear, view [x, y] */
  draw(o) {
    const gl = this.gl, L = this.list(), i = o.still === undefined ? -1 : o.still, photo = !!o.photo, sun = this.sun; this.stamp++; if (this.stale) this.contact();
    /* lights of this pass */
    let d = sun; if (i >= 0) { const a = spread(i, 2) * 6.2832, r = Math.sqrt(spread(i, 3)) * 0.03; d = [sun[0] + Math.cos(a) * r, sun[1] + Math.sin(a) * r, sun[2] + Math.cos(a * 1.7) * r]; }
    if (this.stale || i >= 0 || !this.L1) this.L1 = this.cast(this.s1, L, { dir: photo ? [0.18, 0.96, 0.22] : d }, this.lid); this.stale = false;
    let L2 = [0, 0, 0, 0], pick = -1, gain = photo ? (o.photo.shadow || 1) : 1; const nw = photo ? 0 : this.win.length;
    if (i >= 0) {
      if (!nw || i % 2 === 0) { const j = nw ? i / 2 : i, a = spread(j, 2) * 6.2832 + 0.3, y = 0.36 + 0.64 * spread(j, 3), q = Math.sqrt(1 - y * y), v = [Math.cos(a) * q, y, Math.sin(a) * q]; L2 = [...v, 1]; this.L2 = this.cast(this.s2, L, { dir: v }); if (!photo) gain = nw ? 2.6 : 1.3; }
      else { const j = (i - 1) / 2; pick = j % nw; const w = this.win[pick], a = (spread(j, 2) * 2 - 1) * w.w, y = (spread(j, 3) * 2 - 1) * w.h, e = [w.c[0] + w.t[0] * a + w.n[0] * 9, w.c[1] + y, w.c[2] + w.t[1] * a + w.n[1] * 9], ax = [w.n[0] * 0.92, -0.39, w.n[1] * 0.92]; L2 = [...e, 2]; this.L2 = this.cast(this.s2, L, { pos: e, axis: ax, skip: this.ws.findIndex(z => z.n === w.n && z.t === w.t) }); }
    }
    /* the picture */
    let M = o.M; if (i >= 0 && !o.steady) { M = Float32Array.from(M); const jx = (spread(i, 2) - 0.5) * 2 / o.w, jy = (spread(i, 3) - 0.5) * 2 / o.h; for (let c = 0; c < 4; c++) { M[c * 4] += jx * M[c * 4 + 3]; M[c * 4 + 1] += jy * M[c * 4 + 3]; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb || null); gl.viewport(o.x || 0, o.y || 0, o.w, o.h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); if (o.clear !== false) gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); const lt = o.lin ? 1 : 0;
    if (!photo && !o.roof) { const b = this.bb, m = 95; gl.disable(gl.DEPTH_TEST); const e = Math.max(b[2] - b[0], b[3] - b[1]) + 2 * m; this.strip(M, [[b[0] - m, -9, b[1] - m + 22], [b[0] - m + e, -9, b[1] - m + 22], [b[0] - m + e, -9, b[1] - m + 22 + e], [b[0] - m, -9, b[1] - m + 22 + e]], { k: 3, a: 0.34, tex: this.under(m, e) }); }
    gl.enable(gl.DEPTH_TEST); const u = this.main.u, W = (n, v) => gl.uniform1f(u(n), v), X = (n, v) => gl.uniform3fv(u(n), v); gl.useProgram(this.main.p); this.attrs(3); gl.uniformMatrix4fv(u('M'), false, M); gl.uniform4fv(u('C'), this.col); X('E', o.eye); const w0 = photo ? o.photo.warm || [1, 1, 1] : [1, 1, 1], bright = photo ? o.photo.bright || 1 : 1, tint = v => v.map((q, k) => q * w0[k] * bright);
    X('sunD', this.sun); X('sunC', photo ? V0 : this.lid ? [1.75, 1.42, 0.95] : [0.72, 0.64, 0.52]); X('skyC', [1.62, 1.61, 1.57]); X('amb', tint(photo ? [0.46, 0.45, 0.44] : [0.51, 0.485, 0.45])); X('dome', tint(photo ? [0.62, 0.6, 0.58] : this.lid ? [0.75, 0.72, 0.665] : [0.92, 0.87, 0.79])); X('hi', V0); X('sz', V0); X('rugA', lin(this.st.accent)); X('rugB', lin(this.st.cushA)); W('H', photo ? 0 : this.room.h); W('seed', i < 0 ? 0 : (i * 0.618) % 1); W('lin', lt); W('clip', 0); W('rugP', this.st.rugP || 0); W('px', 0.12); W('mode', 0); W('gain', gain); gl.uniform4fv(u('L2'), L2);
    const wc = new Float32Array(12), wn = new Float32Array(12); if (!photo) this.win.forEach((w, k) => { wc.set([...w.c, w.w], k * 4); wn.set([w.n[0], w.n[1], w.h, i < 0 ? 1 : k === pick ? 2 * nw : 0], k * 4); }); gl.uniform4fv(u('Wc'), wc); gl.uniform4fv(u('Wn'), wn); gl.uniform4fv(u('aR'), this.aR); gl.uniformMatrix4fv(u('P1'), false, this.L1.M); gl.uniform4fv(u('Z1'), this.L1.Z); const l2 = this.L2 || this.L1; gl.uniformMatrix4fv(u('P2'), false, l2.M); gl.uniform4fv(u('Z2'), l2.Z);
    const fk = this.fk, long = this.bb[3] - this.bb[1] > this.bb[2] - this.bb[0]; gl.uniform4f(u('fR'), ...(fk === 0 ? [1 / 320, 1 / 224] : fk === 1 ? [1 / 216, 1 / 216] : fk === 2 || fk === 3 ? [1 / 240, 1 / 240] : fk === 4 ? [1 / 120, 1 / 120] : [1 / 60, 1 / 60]), fk >= 2 && fk <= 4 ? 0.1 : 0.24, fk === 1 ? 2 : fk === 0 && long ? 1 : 0);
    [['D', this.grain], ['F', this.ftex], ['A', this.shade], ['S1', this.s1.tex], ['S2', i < 0 ? this.s1.tex : this.s2.tex]].forEach(([n, t], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(n), k); }); gl.activeTexture(gl.TEXTURE0);
    const go = g => { this.bind(g, true); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); }; gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    if (photo) { W('mode', 2); this.put(u); const b = this.aR, h = 0.2; if (!this.carpet) this.carpet = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.carpet); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([b[0], h, b[1], b[0], h, b[1] + b[3], b[0] + b[2], h, b[1] + b[3], b[0], h, b[1], b[0] + b[2], h, b[1] + b[3], b[0] + b[2], h, b[1]]), gl.DYNAMIC_DRAW); this.attrs(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.vertexAttrib3f(1, 0, 1, 0); gl.vertexAttrib1f(2, 0); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true); this.attrs(3); W('mode', 0); }
    else if (this.shell) { this.put(u); go(this.mesh.get('#floor')); go(this.mesh.get('#base')); if (o.roof) go(this.mesh.get('#ceil')); W('clip', 1); this.shell.walls.forEach((w, k) => { const c = o.cut ? o.cut[k] : 1; if (c < 0.01) return; this.put(u, 0, (c - 1) * (this.room.h + 1), 0); go(this.mesh.get('#w' + k)); if (w.glass) go(this.mesh.get('#g' + k)); }); W('clip', 0); }
    for (const q of L) { gl.uniform3f(u('sz'), q.it.w, q.it.h, q.it.d); if (o.hot === q.it.id) X('hi', [1, 0.62, 0.02]); this.put(u, q.p.x, q.p.lift || 0, q.p.y, q.p.r, q.p.k); go(q.g); if (o.hot === q.it.id) X('hi', V0); }
    gl.disable(gl.CULL_FACE); if (o.tapes) { gl.depthMask(false); for (const t of o.tapes) this.tape(M, o.eye, t, lt); gl.depthMask(true); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (this.mesh.size > 70) this.forget((k, g) => k[0] !== '#' && g.used < this.stamp - 40);
  }

  /* many passes, averaged. Returns the number of passes so far; show() puts the average on the canvas */
  begin(w, h) { if (!this.deep) return false; if (!this.acc || this.acc.w !== w || this.acc.h !== h) { if (this.acc) { this.drop(this.acc); this.drop(this.cur); } this.acc = this.target(w, h, true); this.cur = this.target(w, h, true); if (!this.acc.ok || !this.cur.ok) { this.drop(this.acc); this.drop(this.cur); this.acc = this.cur = this.deep = null; return false; } } this.n = 0; const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true; }
  more(o) { const gl = this.gl; this.draw({ ...o, fb: this.cur.fb, w: this.acc.w, h: this.acc.h, lin: 1, still: this.n }); gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.fb); gl.viewport(0, 0, this.acc.w, this.acc.h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.screen(this.cur.tex, 3, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return ++this.n; }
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
  async still(o, w, h, passes = 40) {
    const c = el('canvas', '', { width: w, height: h }), x = c.getContext('2d'), rest = () => new Promise(r => setTimeout(r, 0));
    if (this.begin(w, h)) { const nw = Math.max(1, this.win.length), n = Math.ceil(passes / 2 / nw) * 2 * nw; for (let i = 0; i < n; i++) { if (this.gl.isContextLost()) throw new Error('lost'); this.more(o); if (i % 4 === 3) await rest(); } x.putImageData(this.read(w, h, fb => this.show(fb)), 0, 0); this.drop(this.acc); this.drop(this.cur); this.acc = this.cur = null; return c; }
    const k = Math.min(2, this.maxTex / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), b = el('canvas', '', { width: W, height: H }); b.getContext('2d').putImageData(this.read(W, H, fb => this.draw({ ...o, fb, w: W, h: H })), 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); return c;
  }
  /* give everything back to the phone */
  end() { const gl = this.gl; this.room = null; const x = !this.o.keep && gl.getExtension('WEBGL_lose_context'); if (x && !gl.isContextLost()) x.loseContext(); }
}

/* a real measuring tape: one mark a centimetre, a number every ten. Sizes are powers of two for WebGL 1. */
export function tapeCanvas(cm, small, wide = 20, text) {
  const H = small ? 128 : 64, ideal = cm / wide * H, W = Math.max(128, Math.min(2048, 2 ** Math.round(Math.log2(ideal)))), q = W / ideal, c = el('canvas', '', { width: W, height: H }), x = c.getContext('2d'), s = ideal / cm; x.scale(q, 1); x.fillStyle = TAPE; x.fillRect(0, 0, ideal, H); x.fillStyle = INK; const t = text || String(Math.round(cm)), big = small ? 0.78 : 0.86; let f = H * big; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${f}px ${FONT}`; let m = x.measureText(t).width; if (m > ideal * 0.8) { f *= ideal * 0.8 / m; x.font = `600 ${f}px ${FONT}`; m = x.measureText(t).width; }
  const k = m / 2 + H * 0.24; for (let i = 1; i < cm; i++) { if (s < 1.6 && i % 5 || Math.abs(i * s - ideal / 2) < k) continue; const h = H * (i % 10 === 0 ? 0.42 : i % 5 === 0 ? 0.3 : 0.17), w = Math.max(0.8, (i % 10 ? 0.16 : 0.3) * s); x.fillRect(i * s - w / 2, 0, w, h); if (small && i % 10 === 0) x.fillRect(i * s - w / 2, H - h * 0.5, w, h * 0.5); }
  if (!small) { x.font = `600 ${H * 0.4}px ${FONT}`; for (let i = 20; i < cm - 8; i += 20) if (Math.abs(i * s - ideal / 2) > k + H * 0.5) x.fillText(String(i), i * s, H * 0.72); } x.font = `600 ${f}px ${FONT}`; x.fillText(t, ideal / 2, H * 0.54); x.fillRect(0, 0, Math.max(1.5, s * 0.4), H); x.fillRect(ideal - Math.max(1.5, s * 0.4), 0, Math.max(1.5, s * 0.4), H); return c;
}

/* "As it is": draws the room of js/real.js with its own photo, inside the painter of gl.js.
     r = new Real(painter, R)   R from js/real.js or from the store; throws when the graphics chip cannot take it (then the drawing view stays)
     r.draw(o)                  like Painter.draw(o), same options. The walls, the floor and the things of the photo come from here;
                                the painter then adds what is only drawn: tapes, and the things whose photo is not good enough (its own models)
     r.suits(room)              false when the plan has other corners than the photo's; then the drawing must be shown
     r.build() after a lost context, r.end() gives everything back
   The photo already has its light, so nothing is lit here. A thing that was moved gets a soft shadow under it; one at its old place has its own in the photo. */
import { Painter } from './gl.js';
import { triangulate, bounds, RAD } from './base.js';
import { lin } from './style.js';

const VS = 'attribute vec3 p;attribute vec2 t;attribute vec4 s;uniform mat4 M;uniform vec4 T,Q;uniform vec3 Z;varying vec2 u;varying vec4 c;void main(){vec3 q=p*Z*Q.z;u=t;c=s;gl_Position=M*vec4(T.x+q.x*Q.x-q.z*Q.y,T.y+q.y,T.z+q.x*Q.y+q.z*Q.x,1.);}';
/* back(): the averaging of many passes counts in light, not in screen colours (see tone in shaders.js) */
const FS = `precision highp float;varying vec2 u;varying vec4 c;uniform sampler2D X;uniform float lin;uniform vec4 hi;
vec3 back(vec3 c){vec3 x=c;for(int i=0;i<3;i++)x-=(mix(x,x*x*(3.-2.*x),.22)-c)/(.78+1.32*x*(1.-x));c=clamp(x,0.,1.);return -log(max(1.-pow(c,vec3(2.2)),.004))/1.3;}
void main(){vec3 q=mix(c.rgb,c.rgb*texture2D(X,u).rgb,c.a);q=mix(q,hi.rgb,hi.a);gl_FragColor=vec4(lin>.5?back(q):q,1.);}`;
const THICK = 11, TOP = [62, 55, 45]; // the foot and the top of the walls, as in the drawing
const POT = n => (n & (n - 1)) === 0;

export class Real {
  constructor(p, R) { this.p = p; this.R = R; this.off = false; if (R.shell.tex.w > p.maxTex || R.shell.tex.h > p.maxTex || R.tex.w > p.maxTex || R.tex.h > p.maxTex) throw new Error('too large'); this.build(); }
  /* everything that lives on the graphics chip */
  build() {
    const gl = this.p.gl, R = this.R; while (gl.getError() && !gl.isContextLost()) { /* old ones are not ours */ } this.prog = this.p.prog(VS, FS); this.wide = !!gl.getExtension('OES_element_index_uint'); this.sheets = [this.sheet(R.shell.tex), this.sheet(R.tex)]; this.key = '';
    this.mesh = new Map(); for (const t of R.things) { if (!t.good || t.p.length / 3 > 65535 && !this.wide) continue; const n = t.p.length / 3, a = new ArrayBuffer(n * 20), f = new Float32Array(a), h = new Uint16Array(a), c = new Uint8Array(a); for (let i = 0; i < n; i++) { f.set(t.p.subarray(i * 3, i * 3 + 3), i * 5); h[i * 10 + 6] = t.t[i * 2]; h[i * 10 + 7] = t.t[i * 2 + 1]; c.set(t.c.subarray(i * 4, i * 4 + 4), i * 20 + 16); } this.mesh.set(t.id, this.load(a, t.i)); }
    this.by = new Map(R.things.map(t => [t.id, t])); const e = gl.getError(); if (e && !gl.isContextLost()) { this.end(); throw new Error('no room on the chip'); }
  }
  load(a, i) { const gl = this.p.gl, v = gl.createBuffer(), x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); return { v, x, n: i.length, type: i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; }
  sheet(q) {
    const gl = this.p.gl, t = gl.createTexture(), small = POT(q.w) && POT(q.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, q.w, q.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(q.data.buffer, q.data.byteOffset, q.data.length)); if (small) gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (small && this.p.aniso) gl.texParameterf(gl.TEXTURE_2D, this.p.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
  }
  suits(room) { return room.poly.length === this.R.poly.length; }

  /* floor, ceiling and walls of the plan as it is now: a wall whose length was put right takes its picture along */
  shell(room) {
    const key = JSON.stringify([room.poly, room.h]); if (key === this.key) return; this.key = key; this.free(this.room); const R = this.R, P = room.poly, H = room.h, n = P.length, b = bounds(R.poly), S = R.shell, V = [], I = [], parts = this.parts = {}, w = S.tex.w, h = S.tex.h;
    const put = (x, y, z, r, a, c, col) => { V.push([x, y, z, r ? (r[0] + a * r[2]) / w : 0, r ? (r[1] + c * r[3]) / h : 0, ...(col || [255, 255, 255]), col ? 0 : 255]); return V.length - 1; }, part = (k, make) => { const from = I.length; make(); parts[k] = [from, I.length - from]; };
    const old = q => R.poly[P.findIndex(p => p[0] === q[0] && p[1] === q[1])] || q, flat = (y, r) => { for (const t of triangulate(P)) I.push(...t.map(q => { const o = old(q); return put(q[0], y, q[1], r, (o[0] - b[0]) / (b[2] - b[0]), (o[1] - b[1]) / (b[3] - b[1])); })); };
    part('floor', () => flat(0, S.floor)); part('ceil', () => flat(H, S.ceil));
    const N = this.ws = P.map((A, i) => { const B = P[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return { a: A, b: B, n: [-(B[1] - A[1]) / l, (B[0] - A[0]) / l] }; }), rim = P.map((q, i) => { const e = N[(i + n - 1) % n].n, f = N[i].n, k = THICK / Math.max(0.35, 1 + e[0] * f[0] + e[1] * f[1]); return [q[0] - (e[0] + f[0]) * k, q[1] - (e[1] + f[1]) * k]; });
    N.forEach((q, i) => { const j = (i + 1) % n, { a: A, b: B } = q; part('w' + i, () => { const k = [put(A[0], H, A[1], S.walls[i], 0, 0), put(B[0], H, B[1], S.walls[i], 1, 0), put(B[0], 0, B[1], S.walls[i], 1, 1), put(A[0], 0, A[1], S.walls[i], 0, 1)]; I.push(k[0], k[1], k[2], k[0], k[2], k[3]); }); for (const [m, y] of [['t', H], ['e', 0]]) part(m + i, () => { const k = [put(A[0], y, A[1], null, 0, 0, TOP), put(B[0], y, B[1], null, 0, 0, TOP), put(rim[j][0], y, rim[j][1], null, 0, 0, TOP), put(rim[i][0], y, rim[i][1], null, 0, 0, TOP)]; I.push(k[0], k[1], k[2], k[0], k[2], k[3]); }); });
    const a = new ArrayBuffer(V.length * 20), f = new Float32Array(a), u = new Uint16Array(a), c = new Uint8Array(a); V.forEach((v, i) => { f.set(v.slice(0, 3), i * 5); u[i * 10 + 6] = v[3] * 65535; u[i * 10 + 7] = v[4] * 65535; c.set(v.slice(5), i * 20 + 16); }); this.room = this.load(a, new Uint16Array(I));
  }
  /* is this item shown by its photo? */
  own(id) { const t = this.by.get(id); return !!t && t.good && this.mesh.has(id); }
  /* does the item lie flat on the wall or floor of the photo and has not been moved since? then the picture of the wall or floor shows it */
  painted(it, p) { const f = this.flat || (this.flat = new Map()); if (!this.R.flat.includes(it.id)) return false; if (!f.has(it.id)) f.set(it.id, [it.x, it.y]); const q = f.get(it.id); return Math.hypot(p.x - q[0], p.y - q[1]) < 3; }

  draw(o) {
    const P = this.p, gl = P.gl, R = this.R, i = o.still === undefined ? -1 : o.still, base = Painter.prototype; if (!P.room || !this.suits(P.room)) return base.draw.call(P, o); this.shell(P.room);
    let M = o.M; if (i >= 0 && !o.steady) { const h = (n, b) => { let f = 1, r = 0; for (n++; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r; }, jx = (h(i, 2) - 0.5) * 2 / o.w, jy = (h(i, 3) - 0.5) * 2 / o.h; M = Float32Array.from(M); for (let c = 0; c < 4; c++) { M[c * 4] += jx * M[c * 4 + 3]; M[c * 4 + 1] += jy * M[c * 4 + 3]; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb || null); gl.viewport(o.x || 0, o.y || 0, o.w, o.h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); if (o.clear !== false) gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); if (!o.roof && o.under !== false) P.ground(M);
    const u = this.prog.u, use = () => { gl.enable(gl.DEPTH_TEST); gl.useProgram(this.prog.p); P.attrs(3); gl.uniformMatrix4fv(u('M'), false, M); gl.uniform1f(u('lin'), o.lin ? 1 : 0); gl.uniform1i(u('X'), 0); gl.uniform4f(u('hi'), 0, 0, 0, 0); gl.uniform3f(u('Z'), 1, 1, 1); gl.activeTexture(gl.TEXTURE0); }, bind = g => { gl.bindBuffer(gl.ARRAY_BUFFER, g.v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.x); };
    use(); gl.bindTexture(gl.TEXTURE_2D, this.sheets[0]); P.put(u); bind(this.room); const part = k => { const q = this.parts[k]; gl.drawElements(gl.TRIANGLES, q[1], gl.UNSIGNED_SHORT, q[0] * 2); };
    // a wall is seen from inside the room only: seen from outside it would hide the room, so there is just its foot
    part('floor'); if (o.roof) part('ceil'); this.ws.forEach((w, k) => { const seen = (o.eye[0] - w.a[0]) * w.n[0] + (o.eye[2] - w.a[1]) * w.n[1] > 0; if (seen) part('w' + k); if (o.roof) return; if (o.wall === k) gl.uniform4f(u('hi'), 1, 0.79, 0.16, 1); part((seen ? 't' : 'e') + k); if (o.wall === k) gl.uniform4f(u('hi'), 0, 0, 0, 0); });
    // soft shadows of what was moved, then the things
    const items = new Map(P.items.map(it => [it.id, it])), L = []; for (const t of R.things) { const it = items.get(t.id); if (t.loose) { if (t.good && this.mesh.has(t.id)) L.push({ t, p: { x: t.at.x, y: t.at.y, r: t.at.r, k: 1 }, it: null }); continue; } const p = it && P.pose.get(it.id); if (p && p.k > 0.01 && this.own(t.id)) L.push({ t, p, it, far: Math.hypot(p.x - t.at.x, p.y - t.at.y) > 4 || Math.abs(((p.r - t.at.r) % 360 + 540) % 360 - 180) > 3 }); }
    const gone = L.filter(q => q.far && !(q.t.at.up > 20)); if (gone.length) { gl.depthMask(false); for (const { it, p } of gone) { const r = 16, a = p.r * RAD, c = Math.cos(a), s = Math.sin(a), w = it.w / 2 + r, d = it.d / 2 + r, y = 0.5, q = (x, z) => [p.x + x * c - z * s, y, p.y + x * s + z * c]; P.strip(M, [q(-w, -d), q(w, -d), q(w, d), q(-w, d)], { k: 1, a: (p.lift ? 0.3 : 0.5) * p.k, g: [w * 2, d * 2, r, 0] }); } gl.depthMask(true); use(); }
    gl.bindTexture(gl.TEXTURE_2D, this.sheets[1]); for (const { t, p, it } of L) { const a = t.at, hi = it && o.bad && o.bad.has(it.id) ? [0.86, 0.1, 0.06, 0.5] : it && o.hot === it.id ? [1, 0.79, 0.16, 0.24] : null; if (hi) gl.uniform4f(u('hi'), ...hi); gl.uniform3f(u('Z'), it ? it.w / a.w : 1, it ? it.h / a.h : 1, it ? it.d / a.d : 1); P.put(u, p.x, p.lift || 0, p.y, p.r, p.k); const g = this.mesh.get(t.id); bind(g); gl.drawElements(gl.TRIANGLES, g.n, g.type, 0); if (hi) gl.uniform4f(u('hi'), 0, 0, 0, 0); }
    // what is only drawn: models for the rest, tapes, the green of free places
    const model = q => !this.own(q.it.id) && !this.painted(q.it, q.p), rest = base.list.call(P).filter(model); this.slow = rest.length > 0;
    if (rest.length || o.tapes && o.tapes.length || o.stain) { const shell = P.shell, paint = P.now && P.now.it, lent = []; if (paint) for (const { it } of rest) { const c = R.tones && R.tones[it.id]; if (c && !paint.has(it.id)) { paint.set(it.id, lin(c)); lent.push(it.id); } } /* the app's model beside the photo: in the colour that the photo shows */ P.shell = null; P.list = () => rest; try { base.draw.call(P, { ...o, M, steady: true, clear: false, under: false, wipe: undefined, cut: null }); } finally { P.shell = shell; delete P.list; for (const id of lent) paint.delete(id); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  free(g) { if (!g) return; const gl = this.p.gl; gl.deleteBuffer(g.v); gl.deleteBuffer(g.x); }
  end() { const gl = this.p.gl; for (const g of this.mesh ? this.mesh.values() : []) this.free(g); this.free(this.room); this.room = null; this.key = ''; if (this.mesh) this.mesh.clear(); for (const t of this.sheets || []) gl.deleteTexture(t); this.sheets = []; if (this.prog) { gl.deleteProgram(this.prog.p); this.prog = null; } }
}

/* A made-up phone with a made-up room for WebXR: a floor 1.42 m below the start, a table, a camera we can put anywhere.
   X.cam = { x, y, z, yaw, pitch } in metres and radians; X.deny = name of an error; X.noise = metres. For tests only. */
const X = window.X = { cam: { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.7 }, floor: -1.42, table: { y: -0.7, x: [-0.5, 0.5], z: [-1.5, -0.4] }, noise: 0.006, fov: 1.05, log: [], frames: 0, away: false };
const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); };
X.axes = c => { const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); return { r: [cy, 0, -sy], u: [sy * sp, cp, cy * sp], b: [sy * cp, -sp, cy * cp] }; }; // right, up, backwards
const rigid = (R, U, B, p) => ({ position: { x: p[0], y: p[1], z: p[2] }, matrix: new Float32Array([...R, 0, ...U, 0, ...B, 0, ...p, 1]), inverse: { matrix: new Float32Array([R[0], U[0], B[0], 0, R[1], U[1], B[1], 0, R[2], U[2], B[2], 0, -(R[0] * p[0] + R[1] * p[1] + R[2] * p[2]), -(U[0] * p[0] + U[1] * p[1] + U[2] * p[2]), -(B[0] * p[0] + B[1] * p[1] + B[2] * p[2]), 1]) } });
/* where a point of the room lands on the screen, in CSS px; written out on its own so that it checks the app */
X.px = (x, y, z) => { const c = X.cam, a = X.axes(c), d = [x - c.x, y - c.y, z - c.z], q = v => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], t = Math.tan(X.fov / 2), w = -q(a.b); return [(q(a.r) / w / (t * innerWidth / innerHeight) * 0.5 + 0.5) * innerWidth, (0.5 - q(a.u) / w / t * 0.5) * innerHeight, w]; };
X.ray = (px, py, y = X.floor) => { const c = X.cam, a = X.axes(c), t = Math.tan(X.fov / 2), u = (px / innerWidth * 2 - 1) * t * innerWidth / innerHeight, v = (1 - py / innerHeight * 2) * t, d = [0, 1, 2].map(i => a.r[i] * u + a.u[i] * v - a.b[i]), k = (y - c.y) / d[1]; return k > 0 ? [c.x + d[0] * k, y, c.z + d[2] * k] : null; };
window.XRWebGLLayer = class { constructor(s, gl) { this.gl = gl; this.framebuffer = null; const c = this.cv = gl.canvas; c.width = innerWidth * 2; c.height = innerHeight * 2; c.id = 'xr'; Object.assign(c.style, { position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', zIndex: 900 }); document.body.append(c); } getViewport() { return { x: 0, y: 0, width: this.cv.width, height: this.cv.height }; } };
window.XRRigidTransform = class { constructor(p) { this.position = p; } };
class Session extends EventTarget {
  constructor(o) { super(); this.o = o; this.renderState = {}; this.live = true; }
  updateRenderState(s) { Object.assign(this.renderState, s); } async requestReferenceSpace(k) { return k; } async requestHitTestSource(o) { return o; }
  async end() { if (!this.live) return; this.live = false; if (this.renderState.baseLayer) this.renderState.baseLayer.cv.remove(); this.dispatchEvent(new Event('end')); }
  requestAnimationFrame(f) { requestAnimationFrame(t => { if (!this.live) return; X.frames++; f(t, this.frame()); if (X.grab) { const c = this.renderState.baseLayer.cv, gl = this.renderState.baseLayer.gl, b = new Uint8Array(c.width * c.height * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, b); const g = X.grab; X.grab = null; g({ w: c.width, h: c.height, b }); } }); }
  frame() {
    const c = { ...X.cam }, a = X.axes(c), T = rigid(a.r, a.u, a.b, [c.x, c.y, c.z]); return {
      getViewerPose: () => (X.away ? null : { transform: T, views: [{ projectionMatrix: persp(X.fov, innerWidth / innerHeight, 0.05, 40), transform: T }] }),
      getHitTestResults: () => { if (X.blank) return []; /* a floor without any pattern */ const d = a.b.map(v => -v), hit = (y, r) => { const k = (y - c.y) / d[1], p = [c.x + d[0] * k, y, c.z + d[2] * k]; return k > 0 && k < 8 && (!r || (p[0] > r.x[0] && p[0] < r.x[1] && p[2] > r.z[0] && p[2] < r.z[1])) ? { k, p } : null; }, h = [X.table && hit(X.table.y, X.table), hit(X.floor)].filter(Boolean).sort((p, q) => p.k - q.k)[0]; if (!h) return []; h.p[1] += (Math.random() - 0.5) * 2 * X.noise; return [{ getPose: () => ({ transform: rigid([1, 0, 0], [0, 1, 0], [0, 0, 1], h.p) }) }]; },
      createAnchor: async t => { X.log.push('anchor'); return { anchorSpace: t.position, delete() {} }; }, getPose: s => ({ transform: { position: s } })
    };
  }
}
Object.defineProperty(navigator, 'xr', { configurable: true, value: { isSessionSupported: async k => k === 'immersive-ar', requestSession(k, o) { X.log.push(X.inTap ? 'asked in the tap' : 'asked too late'); X.options = o; if (X.deny) return Promise.reject(new DOMException('no', X.deny)); return Promise.resolve(X.session = new Session(o)); } } });
addEventListener('click', () => { X.inTap = true; }, true); addEventListener('click', () => { X.inTap = false; });

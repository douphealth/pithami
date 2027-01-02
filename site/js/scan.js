/* Turning round once with the phone: the two eyes, the round of places to look at, and the work on the pictures. No page in here (screens/scan.js draws).
     able()              → Promise<{ ar, hold, hand, cam }>   ar: the phone knows its place in the room and hands out its pictures (Chrome on Android); hold: camera + motion sensor
                           ar says nothing about depth: whether this phone measures depth is known only inside a running session, see .proof
     .proof              what a scan really had, filled while it runs: { tracking: true once the phone found its place, depth: 'none' | 'allowed' | 'used', floor: 'touch' | 'plane' | 'depth' | '' }
     new Eye.ar(root) / new Eye.hold(root)
        .start()         → Promise. CALL IT STRAIGHT IN THE TAP. Fails with 'denied' | 'noCamera' | 'noSensor' | 'failed'
        .look()          → where the phone looks now { R, yaw, el, roll, speed (degrees a second), turned, p } or null
        .take()          → one picture with exactly this direction, or null (try again with the next look)
        .again()         after a sleep;   .end();   .gone(why), .jumped() are called by the eye
       both take options (js/cam.js uses them; without them everything is as above): new Eye.ar(root, { depth: true }), new Eye.hold(root, { width, height, blind: true })
         .take({ dots })      a larger picture;   Eye.ar .each(frame, view, matrix, now) in every frame;   .felt({ x, y, z, now }) every level place the phone finds, in its own metres
         blind: true          goes on without the motion sensor: .look() stays null, pictures come with R of a level phone and blind: true
     Round               which places are still open, where to look next
     Work                pictures wait here for the nets (brain.js), one after the other; the plan so far comes from a worker (scan-live.js)
   A picture's record (F) for scan-geo.js and scan-room.js:
     { id, R: [9] row by row, world from camera (columns: right, up, ahead; world x right, y ahead, z up), fx, fy (focal length ÷ width, ÷ height), p: [x, y, z] cm, z above the floor,
       turned (radians since the start, clockwise plus), lab, W, H, dep, dw, dh, pic: Promise<Blob> (JPEG, 480 long), w, h, t }
   Nothing is kept on the phone and nothing is sent: the pictures live in memory until the room is there. */
import { lookOf, wrap } from './aim-geo.js';
import { Ground } from './ground.js';
import { h } from './dom.js';

const RAD = Math.PI / 180, TAU = 2 * Math.PI, hyp = Math.hypot, clock = () => performance.now(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** the two rows of places, up and down; the circle on which a held phone moves round the body; usual height of the eyes less a hand (cm) */
export const ROWS = [20 * RAD, -25 * RAD], ARM = 38, EYE = 150;
/** dots of a kept picture: enough for both nets, small enough for twenty of them */
const DOTS = 480 * 640;

export async function able() {
  let ar = false; try { ar = !!navigator.xr && typeof XRWebGLBinding === 'function' && 'getCameraImage' in XRWebGLBinding.prototype && await navigator.xr.isSessionSupported('immersive-ar'); } catch { /* not asked, not there */ }
  const hand = ar || matchMedia('(pointer: coarse)').matches, cam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); return { ar, hold: hand && cam && 'DeviceOrientationEvent' in window, hand, cam };
}

/* ---------- directions ---------- */
/** the browser's three angles and the turn of the screen → R of what the camera shows on the screen */
export function heldR(alpha, beta, gamma, screen = 0) {
  const q = lookOf(alpha, beta, gamma), c = Math.cos(screen * RAD), s = Math.sin(screen * RAD), r = q.right.map((v, i) => v * c - q.up[i] * s), u = q.right.map((v, i) => v * s + q.up[i] * c), d = q.d; return [r[0], u[0], d[0], r[1], u[1], d[1], r[2], u[2], d[2]];
}
/** the matrix of a WebXR view → R; its y is up and it looks along minus z */
export const realR = m => [m[0], m[4], -m[8], -m[2], -m[6], m[10], m[1], m[5], -m[9]];
export const yawOfR = R => Math.atan2(R[2], R[5]), elOfR = R => Math.asin(clamp(R[8], -1, 1)), rollOfR = R => Math.atan2(R[6], R[7]);
/** the middle of several directions that lie close together */
function meanR(L) {
  const m = new Array(9).fill(0); for (const R of L) for (let i = 0; i < 9; i++) m[i] += R[i]; const norm = v => { const l = hyp(...v) || 1; return v.map(x => x / l); }, d = norm([m[2], m[5], m[8]]); let r = [m[0], m[3], m[6]]; const k = r[0] * d[0] + r[1] * d[1] + r[2] * d[2]; r = norm(r.map((v, i) => v - k * d[i])); const u = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]]; // right × ahead = up
  return [r[0], u[0], d[0], r[1], u[1], d[1], r[2], u[2], d[2]];
}
/** turned further by an angle, clockwise */
export const about = (R, by) => { if (!by) return R; const c = Math.cos(by), s = Math.sin(by); return [R[0] * c + R[3] * s, R[1] * c + R[4] * s, R[2] * c + R[5] * s, R[3] * c - R[0] * s, R[4] * c - R[1] * s, R[5] * c - R[2] * s, R[6], R[7], R[8]]; };
const between = (A, B) => { let s = 0; for (let i = 0; i < 9; i++) s += A[i] * B[i]; return Math.acos(clamp((s - 1) / 2, -1, 1)); };

/** what the phone did in the last two seconds */
class Trail {
  constructor() { this.L = []; this.turned = 0; this.last = null; }
  push(t, R, p) { if (hyp(R[2], R[5]) > 0.2) { const y = yawOfR(R); if (this.last !== null) this.turned += wrap(y - this.last); this.last = y; } this.L.push({ t, R, p, turned: this.turned }); if (this.L.length > 240) this.L.splice(0, 80); }
  /** the direction at a moment, the shaking taken out; null when nothing was heard around it */
  at(t, half = 45) { const S = this.L.filter(q => Math.abs(q.t - t) <= half); if (!S.length) return null; const n = S.length, k = S[n >> 1]; return { R: n > 1 ? meanR(S.map(q => q.R)) : k.R, turned: S.reduce((s, q) => s + q.turned, 0) / n, p: k.p ? [0, 1, 2].map(i => S.reduce((s, q) => s + q.p[i], 0) / n) : null, t }; }
  /** degrees a second over the last quarter of a second */
  get speed() { const e = this.L[this.L.length - 1]; if (!e) return 999; const a = this.at(e.t - 40, 40), b = this.at(e.t - 270, 40); return a && b ? between(a.R, b.R) / 0.23 / RAD : 999; }
  get now() { const e = this.L[this.L.length - 1]; return e && clock() - e.t < 900 ? this.at(e.t - 25, 30) : null; }
  clear() { this.L = []; this.last = null; }
}
const state = (T, q) => q && { R: q.R, yaw: yawOfR(q.R), el: elOfR(q.R), roll: rollOfR(q.R), turned: q.turned, p: q.p, t: q.t, speed: T.speed };

/* ---------- pictures ---------- */
const sheet = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
/** how bright it is (0 to 255) and a tiny grey copy: for the lens, for finding the place again */
const G = 128; let tiny = null;
function grey(cv) { const k = G / Math.max(cv.width, cv.height), w = Math.round(cv.width * k), hh = Math.round(cv.height * k); tiny = tiny || sheet(G, G); const c = tiny.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'medium'; c.drawImage(cv, 0, 0, w, hh); const b = c.getImageData(0, 0, w, hh).data, g = new Uint8Array(w * hh); let s = 0; for (let i = 0; i < g.length; i++) { const v = (b[i * 4] * 77 + b[i * 4 + 1] * 151 + b[i * 4 + 2] * 28) >> 8; g[i] = v; s += v; } return { g, w, h: hh, light: s / g.length }; }
/** the small picture that stays, for the room "as it is": 800 dots long, JPEG */
const small = cv => new Promise(r => { const k = Math.min(1, 800 / Math.max(cv.width, cv.height)), c = sheet(Math.round(cv.width * k), Math.round(cv.height * k)); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); c.toBlob(b => { c.width = 0; r(b); }, 'image/jpeg', 0.82); });
const finish = (cv, q, fx, fy, p) => { const s = grey(cv); return { img: cv, w: cv.width, h: cv.height, R: q.R, turned: q.turned, fx, fy, p, t: q.t, grey: s, light: s.light, pic: small(cv) }; };
const fail = why => new Error(why);

/* ---------- the camera and the motion sensor: the phone knows only where it looks ---------- */
class Hold {
  constructor(root, o = {}) { this.root = root; this.o = o; this.way = 'hold'; this.proof = { tracking: false, depth: 'none', floor: '' }; this.T = new Trail(); this.video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true', cls: 'sc-video' }); this.video.muted = true; root.prepend(this.video); this.by = 0; }
  start() { // iPhone: both questions straight out of the tap
    const ask = c => { try { return c && c.requestPermission ? c.requestPermission() : Promise.resolve('granted'); } catch (e) { return Promise.reject(e); } }, a = ask(window.DeviceOrientationEvent), b = ask(window.DeviceMotionEvent); b.catch(() => { });
    return a.catch(() => 'denied').then(async yes => {
      const dumb = () => { if (!this.o.blind) throw fail('noSensor'); this.blind = true; }; if (yes === 'denied') dumb(); this.hear = e => { if ([e.alpha, e.beta, e.gamma].every(Number.isFinite)) this.T.push(clock(), about(heldR(e.alpha, e.beta, e.gamma, (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0), this.by)); }; addEventListener('deviceorientation', this.hear);
      const t0 = clock(); while (!this.T.L.length && !this.blind) { if (this.over) return; if (clock() - t0 > (this.o.blind ? 1500 : 2500)) { dumb(); break; } await new Promise(r => setTimeout(r, 40)); } await this.camera(); this.awake(); const step = () => { if (this.over) return; requestAnimationFrame(step); if (this.tick) this.tick(this.look()); }; requestAnimationFrame(step);
    });
  }
  async camera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw fail('noCamera'); let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: this.o.width || 1440 }, height: { ideal: this.o.height || 1080 }, aspectRatio: { ideal: 4 / 3 } } }); } catch (e) { throw fail(/NotAllowed|Security/.test(e && e.name) ? 'denied' : /NotFound|Overconstrained|NotReadable/.test(e && e.name) ? 'noCamera' : 'failed'); }
    if (this.over) { s.getTracks().forEach(q => q.stop()); return; } if (this.stream) this.stream.getTracks().forEach(q => q.stop()); this.stream = s; const v = this.video; v.srcObject = s; await v.play().catch(() => { });
    if (v.requestVideoFrameCallback && !this.films) { this.films = true; const next = (n, m) => { if (this.over) return; this.shot = { at: m.captureTime && Math.abs(n - m.captureTime) < 400 ? m.captureTime : n - 70, seen: n }; v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); }
    const t0 = clock(); while (!v.videoWidth) { if (this.over) return; if (clock() - t0 > 6000) throw fail('failed'); await new Promise(r => setTimeout(r, 40)); }
  }
  awake() { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { if (this.over) l.release(); else this.lock = l; }, () => { }); }
  look() { return state(this.T, this.T.now); }
  /** focal length ÷ long side: the usual main camera (24 to 26 mm); a wide film cut out of the 4:3 sensor is a little longer. lens() finds the true one */
  get f() { const v = this.video, w = v.videoWidth || 3, hh = v.videoHeight || 4, long = Math.max(w, hh); return Math.min(w, hh) / long > 0.7 ? 0.74 : 0.79; }
  get view() { const v = this.video, w = v.videoWidth || 3, hh = v.videoHeight || 4, long = Math.max(w, hh); return { fx: this.f * long / w, fy: this.f * long / hh, w, h: hh }; }
  place(R) { const y = yawOfR(R); return [ARM * Math.sin(y), ARM * Math.cos(y), EYE]; }
  take({ dots = DOTS } = {}) {
    const v = this.video, V = this.view; if (!v.videoWidth || v.readyState < 2) return null; const now = clock(), s = this.shot, at = s && now - s.seen < 250 ? s.at : now - 70, q = this.T.at(at, 50) || (this.blind ? { R: [1, 0, 0, 0, 0, 1, 0, 1, 0], turned: 0, t: at } : null); if (!q) return null;
    const k = Math.min(1, Math.sqrt(dots / (V.w * V.h))), cv = sheet(Math.round(V.w * k), Math.round(V.h * k)), c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(v, 0, 0, cv.width, cv.height); const o = finish(cv, q, V.fx, V.fy, this.place(q.R)); if (this.blind) o.blind = true; return o;
  }
  again() { this.T.clear(); const s = this.stream && this.stream.getVideoTracks()[0]; this.awake(); if (!s || s.readyState !== 'live' || s.muted) return this.camera().catch(e => this.gone && this.gone(e.message)); return this.video.play().catch(() => { }); }
  end() { this.over = true; removeEventListener('deviceorientation', this.hear); if (this.stream) this.stream.getTracks().forEach(q => q.stop()); this.video.srcObject = null; this.video.remove(); if (this.lock) this.lock.release().catch(() => { }); }
}

/* ---------- the phone knows the real room (WebXR with the camera's pictures: Chrome on Android) ---------- */
const VS = 'attribute vec2 a;uniform vec4 m;varying vec2 q;void main(){q=vec2(a.x*.5+.5,.5-a.y*.5)+m.xy;gl_Position=vec4(a,0.,1.);}', FS = 'precision mediump float;uniform sampler2D s;varying vec2 q;void main(){gl_FragColor=vec4(texture2D(s,q).rgb,1.);}';
class Real {
  constructor(root, o = {}) { this.root = root; this.o = o; this.way = 'ar'; this.proof = { tracking: false, depth: 'none', floor: '' }; this.T = new Trail(); this.floor = new Ground(); this.Y = null; this.lost = 0; this.V = null; }
  start() {
    let ask; try { ask = navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local', 'hit-test', 'dom-overlay', 'camera-access'], optionalFeatures: ['plane-detection', 'anchors', 'local-floor', 'depth-sensing'], domOverlay: { root: this.root }, depthSensing: { usagePreference: ['cpu-optimized'], dataFormatPreference: ['luminance-alpha', 'float32', 'unsigned-short'] } }); } catch (e) { ask = Promise.reject(e); }
    return ask.then(async s => {
      if (this.over) { s.end(); return; } this.xr = s; /* asked for is not given: the session itself says it */ if (s.enabledFeatures && Array.from(s.enabledFeatures).includes('depth-sensing')) this.proof.depth = 'allowed'; s.addEventListener('end', () => { if (!this.over && this.gone) this.gone('closed'); });
      const cv = sheet(4, 4), gl = this.gl = cv.getContext('webgl2', { xrCompatible: true, alpha: true, antialias: false }) || cv.getContext('webgl', { xrCompatible: true, alpha: true, antialias: false }); if (!gl) throw fail('failed'); try { if (gl.makeXRCompatible) await gl.makeXRCompatible(); } catch { /* was asked for that way already */ }
      this.bind = new XRWebGLBinding(s, gl); this.build(gl); s.updateRenderState({ baseLayer: new XRWebGLLayer(s, gl, { alpha: true, antialias: false, depth: false }), depthNear: 0.05, depthFar: 40 });
      this.ref = await s.requestReferenceSpace('local'); if (this.ref.addEventListener) this.ref.addEventListener('reset', () => { this.T.clear(); this.floor = new Ground(); this.Y = null; if (this.jumped) this.jumped(); });
      const eye = await s.requestReferenceSpace('viewer'), probe = async o => { try { return await s.requestHitTestSource(o); } catch { return null; } }; this.src = [await probe({ space: eye })]; if (typeof XRRay === 'function') this.src.push(await probe({ space: eye, offsetRay: new XRRay({ x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: -0.75, z: -1, w: 0 }) })); // the second one looks at the floor while the phone looks at the ceiling
      s.requestAnimationFrame((n, f) => this.frame(n, f)); const t0 = clock(); let seen = 0; while (!this.V || !this.V.cam) { if (this.over) return; if (this.V && !seen) seen = clock(); if (seen ? clock() - seen > 2500 : clock() - t0 > 12000) throw fail('failed'); await new Promise(r => setTimeout(r, 50)); } // the room is seen but no pictures come: the other way does it
    }).catch(e => { throw fail(/NotAllowed|Security/.test(e && e.name) ? 'denied' : 'failed'); });
  }
  build(gl) { // the small painter that brings the camera's texture into a picture of ours
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = this.P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw fail('failed'); this.um = gl.getUniformLocation(P, 'm'); this.us = gl.getUniformLocation(P, 's');
    this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); this.fb = gl.createFramebuffer(); this.tx = gl.createTexture();
  }
  frame(now, f) {
    if (this.over) return; const xr = this.xr, gl = this.gl; xr.requestAnimationFrame((n, q) => this.frame(n, q)); const L = xr.renderState.baseLayer; gl.bindFramebuffer(gl.FRAMEBUFFER, L.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); // nothing of ours over the camera: the page lies on top
    const pose = f.getViewerPose(this.ref); if (!pose || pose.emulatedPosition) { this.lost++; if (this.tick) this.tick(null); return; } this.lost = 0; this.proof.tracking = true; const v = pose.views[0], m = v.transform.matrix, P = v.projectionMatrix, cam = v.camera || null, at = clock();
    this.V = { fx: P[0] / 2, fy: P[5] / 2, ox: P[8] / 2, oy: P[9] / 2, w: cam ? cam.width : innerWidth, h: cam ? cam.height : innerHeight, cam: cam || (this.V && this.V.cam) }; this.T.push(at, realR(m), [m[12] * 100, -m[14] * 100, m[13] * 100]);
    for (const src of this.src) if (src) for (const q of f.getHitTestResults(src)) { const r = q.getPose(this.ref); const g = r && r.transform.matrix; if (g && g[5] > 0.94 && m[13] - g[13] > 0.25) { this.floor.add(g[13], now); if (this.felt) this.felt({ x: g[12], y: g[13], z: g[14], now }); } }
    if (f.detectedPlanes) for (const q of f.detectedPlanes) { if (q.orientation !== 'horizontal') continue; const s = f.getPose(q.planeSpace, this.ref); if (!s) continue; const b = q.polygon.reduce((o, c) => [Math.min(o[0], c.x), Math.max(o[1], c.x), Math.min(o[2], c.z), Math.max(o[3], c.z)], [9, -9, 9, -9]), y = s.transform.matrix[13]; if ((b[1] - b[0]) * (b[3] - b[2]) > 0.4 && m[13] - y > 0.25) this.floor.add(y, now); }
    /* a plain floor, or one full of furniture, has no pattern that the phone could find: then the depth of the picture tells it */
    this.floor.peak = Math.max(this.floor.peak, m[13]); const D = this.floor.depth(f, v, now), low = this.floor.y; if (D) this.proof.depth = 'used'; this.proof.floor = this.floor.how; if (D && this.felt && this.floor.how === 'depth') for (const [x, h1, z] of D) if (Math.abs(h1 - low) < 0.045) this.felt({ x, y: h1, z, now });
    const y = this.floor.y; if (y !== null && m[13] - y > 0.95 && (this.Y === null || Math.abs(this.Y - y) > 0.004)) { this.Y = y; if (this.grounded) this.grounded(); } // a table is not the floor: whoever stands holds the phone a metre above it
    if (this.each) this.each(f, v, m, now); if (this.want && cam) { const { done, dots } = this.want; this.want = null; let o = null; try { o = this.copy(cam, m, dots); if (o && this.taken) this.taken(o, f, v); } catch (e) { console.warn(e); } done(o); } if (this.tick) this.tick(this.look());
  }
  /** the texture lives only inside this moment: painted small, read back, upright, with the axis of the lens in the middle */
  copy(cam, m, dots = DOTS) {
    const gl = this.gl, V = this.V, tex = this.bind.getCameraImage(cam); if (!tex) return null; const k = Math.min(1, Math.sqrt(dots / (cam.width * cam.height))), w = Math.round(cam.width * k), hh = Math.round(cam.height * k);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tx); if (this.tw !== w || this.th !== hh) { this.tw = w; this.th = hh; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, hh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tx, 0); gl.viewport(0, 0, w, hh); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.useProgram(this.P); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.LINEAR); gl.uniform1i(this.us, 0); gl.uniform4f(this.um, -V.ox, -V.oy, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const b = new Uint8ClampedArray(w * hh * 4); gl.readPixels(0, 0, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.xr.renderState.baseLayer.framebuffer);
    const cv = sheet(w, hh); cv.getContext('2d').putImageData(new ImageData(b, w, hh), 0, 0); const e = this.T.L[this.T.L.length - 1], o = finish(cv, { R: realR(m), turned: this.T.turned, t: e.t }, V.fx, V.fy, null); o.raw = [m[12] * 100, -m[14] * 100, m[13] * 100]; o.p = this.above(o.raw); return o;
  }
  /** metres of the phone → cm with the floor at 0; before the floor is known: a usual height */
  above(q) { return [q[0], q[1], this.Y === null ? EYE : q[2] - this.Y * 100]; }
  get view() { return this.V || { fx: 1, fy: 0.75, w: 3, h: 4 }; }
  look() { return this.lost > 12 ? null : state(this.T, this.T.now); }
  take({ dots } = {}) { return new Promise(r => { const w = this.want = { done: r, dots }; setTimeout(() => { if (this.want === w) { this.want = null; r(null); } }, 600); }); }
  again() { }
  end() { this.over = true; if (this.want) this.want.done(null); if (this.xr) this.xr.end().catch(() => { }); const x = this.gl && this.gl.getExtension('WEBGL_lose_context'); if (x) setTimeout(() => { try { x.loseContext(); } catch { /* gone already */ } }, 300); }
}
export const Eye = { hold: Hold, ar: Real };

/* ---------- where to look: two rows of places all round, any order ---------- */
export class Round {
  /* n places in a row so that neighbouring pictures overlap by a sixth */
  constructor(fx, yaw = 0) { const wide = 2 * Math.atan(0.5 / fx); this.n = clamp(Math.ceil(TAU / (wide * 0.84)), 9, 14); this.step = TAU / this.n; this.L = []; ROWS.forEach((el, row) => { for (let i = 0; i < this.n; i++) this.L.push({ row, i, yaw: wrap(yaw + (i + row / 2) * this.step), el, id: 0 }); }); this.dir = 1; this.to = null; this.row = 0; }
  get all() { return this.L.length; } get done() { return this.L.filter(q => q.id).length; } get part() { return this.done / this.all; }
  off(q, look) { return hyp(wrap(q.yaw - look.yaw) * Math.cos((q.el + look.el) / 2), q.el - look.el); }
  /** the open place that the phone looks at, near enough */
  near(look) { let b = null, bd = Math.min(8.5 * RAD, this.step * 0.3); for (const q of this.L) { if (q.id) continue; const d = this.off(q, look); if (d < bd) { bd = d; b = q; } } return b; }
  /** the place to go to next: on in the same direction, first round one row, then the other */
  next(look) {
    const open = this.L.filter(q => !q.id); if (!open.length) { this.to = null; return null; } const near = this.near(look); if (near) { this.to = near; this.row = near.row; return near; } if (this.to && !this.to.id && this.off(this.to, look) < 100 * RAD) return this.to;
    const mine = open.filter(q => q.row === this.row), P = mine.length ? mine : open; let b = null, bd = 1e9; for (const q of P) { const d = wrap(q.yaw - look.yaw) * this.dir, c = d > -0.6 * this.step ? Math.abs(d) : Math.abs(d) + 50 * RAD; if (c < bd) { bd = c; b = q; } } this.to = b; this.row = b.row; return b;
  }
  mark(q, id) { const l = this.last; q.id = id; if (l && l.row === q.row) { const d = wrap(q.yaw - l.yaw); if (Math.abs(d) < 2.2 * this.step) this.dir = Math.sign(d) || 1; } this.last = q; if (this.to === q) this.to = null; }
  drop(id) { const q = this.L.find(p => p.id === id); if (q) { q.id = 0; this.to = q; this.row = q.row; this.last = null; } }
  /** the phone counts from somewhere else since the sleep: the places go with it */
  shift(by) { for (const q of this.L) q.yaw = wrap(q.yaw + by); this.to = null; }
}

/* ---------- a tiny grey picture laid out by bearing and height: finds the place again, and the lens ---------- */
/** grey value at a direction (yaw, el), or -1 outside. f: a factor on the focal length */
function lum(F, R, yaw, el, f = 1) { const ce = Math.cos(el), x = Math.sin(yaw) * ce, y = Math.cos(yaw) * ce, z = Math.sin(el), c = R[2] * x + R[5] * y + R[8] * z; if (c < 0.1) return -1; const u = (0.5 + F.fx * f * (R[0] * x + R[3] * y + R[6] * z) / c) * F.grey.w - 0.5, v = (0.5 - F.fy * f * (R[1] * x + R[4] * y + R[7] * z) / c) * F.grey.h - 0.5, i = Math.floor(u), j = Math.floor(v), w = F.grey.w, g = F.grey.g; if (i < 0 || j < 0 || i >= w - 1 || j >= F.grey.h - 1) return -1; const a = u - i, b = v - j, o = j * w + i; return (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[o + w] * (1 - a) + g[o + w + 1] * a) * b; }
/** how alike two lists are, -1 to 1; places without a value count for nothing */
function alike(A, B) { let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let i = 0; i < A.length; i++) { const x = A[i], y = B[i]; if (x < 0 || y < 0) continue; n++; a += x; b += y; aa += x * x; bb += y * y; ab += x * y; } if (n < 60) return -1; const va = aa - a * a / n, vb = bb - b * b / n; return va < 30 * n || vb < 30 * n ? -1 : (ab - a * b / n) / Math.sqrt(va * vb); }
/** the phone slept and may count its turn from somewhere else: which turn lays this picture onto the ones already taken? → { by, sure } or null */
export function again(F, q) {
  const D = 1.5 * RAD, N = 240, E = 40, e0 = -52 * RAD, eD = 2.5 * RAD, S = new Float32Array(N * E), C = new Float32Array(N * E); for (const f of F) { const y0 = Math.round(yawOfR(f.R) / D); for (let i = -22; i <= 22; i++) for (let j = 0; j < E; j++) { const v = lum(f, f.R, (y0 + i) * D, e0 + j * eD); if (v < 0) continue; const o = (((y0 + i) % N + N) % N) * E + j; S[o] += v; C[o]++; } }
  for (let o = 0; o < S.length; o++) S[o] = C[o] ? S[o] / C[o] : -1; const yaw = yawOfR(q.R), A = []; for (let i = -16; i <= 16; i++) for (let j = 0; j < E; j++) A.push(lum(q, q.R, yaw + i * D, e0 + j * eD)); const y0 = yaw / D, score = []; for (let s = 0; s < N; s++) { const B = []; for (let i = -16; i <= 16; i++) { const o = ((s + i) % N + N) % N * E; for (let j = 0; j < E; j++) B.push(S[o + j]); } let n = 0; for (let k = 0; k < A.length; k++) if (A[k] >= 0 && B[k] >= 0) n++; score.push(n > A.length * 0.22 ? alike(A, B) : -1); }
  let s = 0; for (let i = 1; i < N; i++) if (score[i] > score[s]) s = i; let two = -1; for (let i = 0; i < N; i++) { const d = Math.abs(i - s); if (Math.min(d, N - d) > 5) two = Math.max(two, score[i]); } const a = score[(s + N - 1) % N], b = score[s], c = score[(s + 1) % N], sub = a > -1 && c > -1 ? clamp((a - c) / (2 * (a - 2 * b + c) || 1), -0.5, 0.5) : 0;
  if (!(b > 0.6 && b - two > 0.15)) return null; const by = wrap((s + sub - y0) * D); return { by: near1(F, q, yaw, by, A, D, E, e0, eD), sure: b, two }; // yaw + by = the bearing in the old count
}
/** The phone goes round on a circle at arm's length, so a neighbour of this picture was taken 10 to 20 cm further to the side, and a wall three metres away looks 2 to 4 degrees shifted in it.
    Each neighbour is laid on by itself, and that shift is taken off: how far the neighbour is round the circle, times arm ÷ way to the wall */
function near1(F, q, yaw, by, A, D, E, e0, eD) {
  const L = []; for (const f of F) { const off = wrap(yaw + by - yawOfR(f.R)); if (Math.abs(off) > 34 * RAD) continue; const R = []; for (let d = -7; d <= 7; d++) { const B = []; for (let i = -16; i <= 16; i++) for (let j = 0; j < E; j++) B.push(lum(f, f.R, yaw + by + d * RAD + i * D, e0 + j * eD)); R.push(alike(A, B)); }
    let m = 0; for (let i = 1; i < R.length; i++) if (R[i] > R[m]) m = i; if (R[m] < 0.6 || m === 0 || m === R.length - 1) continue; const a = R[m - 1], b = R[m], c = R[m + 1], sub = a > -1 && c > -1 ? clamp((a - c) / (2 * (a - 2 * b + c) || 1), -0.5, 0.5) : 0; L.push([(m - 7 + sub) * RAD - off * ARM / 300, 1 / (0.1 + Math.abs(off))]); }
  return L.length ? wrap(by + L.reduce((s, v) => s + v[0] * v[1], 0) / L.reduce((s, v) => s + v[1], 0)) : by;
}
/** the true focal length of a held camera: a picture up and one down at about the same bearing share a band; only with the right lens does it fit without a shift. The motion sensor knows the angle between them.
    → a factor on fx and fy, or 1 when nothing sure is seen */
export function lens(F) {
  const up = F.filter(f => elOfR(f.R) > 5 * RAD), low = F.filter(f => elOfR(f.R) < -8 * RAD), pairs = []; for (const a of up) for (const b of low) { const d = Math.abs(wrap(yawOfR(a.R) - yawOfR(b.R))); if (d < 24 * RAD) pairs.push([a, b, wrap(yawOfR(a.R) + wrap(yawOfR(b.R) - yawOfR(a.R)) / 2), d]); } if (pairs.length < 3) return 1; pairs.sort((p, q) => p[3] - q[3]); pairs.length = Math.min(pairs.length, 14);
  const K = []; for (let k = 0.84; k <= 1.161; k += 0.02) K.push(k); const sum = K.map(() => 0); let used = 0;
  for (const [a, b, y] of pairs) { const row = K.map(k => { let best = -1; const A = []; for (let i = -11; i <= 11; i++) for (let e = -14; e <= 8; e++) A.push(lum(a, a.R, y + i * RAD, e * RAD, k)); for (let s = -6; s <= 6; s += 1) { const B = []; for (let i = -11; i <= 11; i++) for (let e = -14; e <= 8; e++) B.push(lum(b, b.R, y + (i + s) * RAD, e * RAD, k)); best = Math.max(best, alike(A, B)); } return best; }), m = Math.max(...row); if (m < 0.65 || row.some(v => v < -0.99)) continue; used++; row.forEach((v, i) => { sum[i] += v - m; }); }
  if (used < 3) return 1; let i = 0; for (let j = 1; j < K.length; j++) if (sum[j] > sum[i]) i = j; if (i === 0 || i === K.length - 1) return 1; const a = sum[i - 1], b = sum[i], c = sum[i + 1]; return K[i] + 0.02 * clamp((a - c) / (2 * (a - 2 * b + c) || 1), -0.5, 0.5);
}

/* ---------- the work: pictures wait for the nets, one after the other ---------- */
/** the net that names things squeezes every picture to a square. A long narrow one (the whole screen of the phone) is shown with black beside it, as 3:4, and cut back afterwards: over four rooms 92 instead of 89 of 100 dots get the right name (test/scan-narrow.mjs) */
export async function show(brain, img, fx, o = {}) {
  const w = img.width, h = img.height, long = Math.max(w, h); if (Math.min(w, h) > 0.62 * long) return brain.look(img, { ...o, f: fx }); const W = Math.max(w, Math.round(0.75 * long)), H = Math.max(h, Math.round(0.75 * long)), a = (W - w) / 2, b = (H - h) / 2, c = sheet(W, H); c.getContext('2d').drawImage(img, a, b);
  const r = await brain.look(c, { ...o, f: fx * w / W }), cut = (A, n, m, x, y) => { const o = new A.constructor(x * y); for (let j = 0; j < y; j++) { const v = Math.min(m - 1, (b + (j + 0.5) / y * h) / H * m | 0) * n; for (let i = 0; i < x; i++) o[j * x + i] = A[v + Math.min(n - 1, (a + (i + 0.5) / x * w) / W * n | 0)]; } return o; }, S = r.lab ? Math.round(Math.sqrt(r.lab.length)) : 0; c.width = 0;
  const dw = Math.round(r.dw * w / W), dh = Math.round(r.dh * h / H); /* the finder's frames without the black beside the picture */ const one = v => Math.min(1, Math.max(0, v)), box = r.box && r.box.map(q => [one((q[0] * W - a) / w), one((q[1] * H - b) / h), one((q[2] * W - a) / w), one((q[3] * H - b) / h), ...q.slice(4)]).filter(q => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01);
  return { lab: r.lab && cut(r.lab, S, S, S, S), dep: r.dep && cut(r.dep, r.dw, r.dh, dw, dh), dw, dh, box };
}
/** a very small copy, only for the colours of the furniture */
function dabs(img) { const k = Math.min(1, 120 / Math.max(img.width, img.height)), c = sheet(Math.round(img.width * k), Math.round(img.height * k)), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); const r = { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; c.width = 0; return r; }
/* say(): something changed (n pictures looked at, a new plan). held: true keeps the pictures waiting until it is false again and run() is called. brain: start, look, size, able as in brain.js
   add({ …, find: false }): without the finder of things, which takes half of the time.   pace: how long the nets take for one picture (ms, the last ones count most), 0 before the second */
export class Work {
  constructor(way, say) { this.way = way; this.say = say; this.F = []; this.wait = []; this.id = 0; this.load = { on: false, part: 0, mb: null, why: '' }; this.plan = null; this.count = 0; this.pace = 0; }
  /** fetches the nets (the first time only) and warms them up. May be called again after it failed */
  open() {
    if (this.opening) return this.opening; const L = this.load; L.why = ''; L.on = true; return this.opening = (async () => {
      try { const m = await import('./brain.js'); const b = this.brain = m.brain || m.default || m; if (b.able && !b.able()) throw Object.assign(new Error('old'), { why: 'old' }); if (L.mb === null) L.mb = b.size ? await b.size(undefined, this.later ? 'boxes' : '') : 0; this.say(); if (this.over) return false; await b.start({ ...(this.later ? { skip: 'boxes' } : {}), progress: v => { L.part = Math.max(L.part, v); this.say(); } }); L.part = 1; L.ready = true; this.say(); this.run(); if (this.later && b.ahead) b.ahead('boxes'); return true; }
      catch (e) { if (!this.over) { console.warn(e); L.on = false; L.why = e && e.why || 'net'; this.opening = null; this.say(); } return false; } finally { L.on = false; }
    })();
  }
  /** one picture more. The big picture is given back as soon as the nets have seen it */
  add(q) { const { img, ...f } = q; f.id = ++this.id; this.F.push(f); this.wait.push([f, img]); this.run(); return f.id; }
  drop(id) { const o = this.F.find(f => f.id === id); if (o && o.img) { o.img.width = 0; o.img = null; } this.F = this.F.filter(f => f.id !== id); this.wait = this.wait.filter(q => q[0].id !== id); if (this.W) this.W.postMessage({ op: 'drop', id }); this.think(); }
  /** pictures whose names and distances are still to come */
  get todo() { return this.wait.length + (this.busy === true ? 1 : 0); }
  async run() {
    if (this.busy || this.held || !this.load.ready || this.over) return; const q = this.next && this.wait.length > 1 ? this.wait.splice(this.next(this.wait), 1)[0] : this.wait.shift(); if (!q) { if (this.rest) this.rest(); this.thing(); return; } const [f, img] = q, t0 = clock(); this.busy = true;
    try { const r = await show(this.brain, img, f.fx, { /* without tracking the distances carry the size too: there they stay as fine as before */ ...(this.later && this.way !== 'hold' ? { quick: true } : {}), ...(this.later || f.find === false ? { boxes: false } : {}) }); if (this.over) return; if (this.count) this.pace = this.pace ? 0.7 * this.pace + 0.3 * (clock() - t0) : clock() - t0; const s = Math.round(Math.sqrt(r.lab.length)); Object.assign(f, { lab: r.lab, W: s, H: s, dep: r.dep, dw: r.dw, dh: r.dh, fd: f.fx, ...(r.box ? { box: r.box, pix: dabs(img) } : {}) }); this.count++; if (this.later && f.find !== false && this.F.includes(f)) f.img = img; else img.width = 0; if (this.F.includes(f)) this.give(f); }
    catch (e) { if (this.over) return; console.warn(e); if (e && (e.why === 'net' || e.why === 'old' || e.why === 'broken')) { this.wait.unshift(q); this.load.ready = false; this.load.why = e.why; this.opening = null; } else this.F = this.F.filter(x => x !== f); } // one bad picture does not end the round
    this.busy = false; if (this.ready) this.ready(); this.say(); this.run();
  }
  /** later: true (js/cam.js): the walls need names and distances only, and the finder of things takes as long as both together. So it looks at a picture only when nothing else waits, and never while somebody waits for the room (hush) */
  async thing() {
    if (!this.later || this.hush || this.busy || this.held || !this.load.ready || this.over || this.wait.length) return; const f = this.F.find(f => f.img && f.lab); if (!f) { if (this.found) this.found(true); return; } const img = f.img; f.img = null; this.busy = 'thing';
    try { const r = await show(this.brain, img, f.fx, { just: 'boxes', quick: this.F.length > 10 }); if (this.over) return; if (r.box) { f.box = r.box; f.pix = dabs(img); if (this.W && this.F.includes(f)) this.W.postMessage({ op: 'box', id: f.id, box: f.box, pix: f.pix }); } } catch (e) { if (this.over) return; console.warn('things', e); if (this.found) this.found(false); } img.width = 0; this.busy = false; this.run();
  }
  /** → true when the finder has seen every picture, false when it could not */
  things() { return new Promise(r => { this.found = v => { this.found = null; r(v); }; this.run(); }); }
  /** the plan so far, away from the page */
  give(f) { if (!this.W) { try { this.W = new Worker(new URL('./scan-live.js', import.meta.url), { type: 'module' }); this.W.onmessage = e => { if (this.over) return; if (e.data.op === 'room') { if (this.told) this.told(e.data); return; } this.thinking = false; this.plan = e.data; this.say(); if (this.more) this.think(); }; this.W.onerror = e => { console.warn(e.message); this.thinking = false; if (this.told) this.told({ draft: null, why: 'error' }); }; } catch (e) { console.warn(e); return; } } this.W.postMessage({ op: 'add', f: { id: f.id, R: f.R, fx: f.fx, fy: f.fy, p: f.p, turned: f.turned, marks: f.marks, lab: f.lab, W: f.W, H: f.H, dep: f.dep, dw: f.dw, dh: f.dh, w: f.w, h: f.h, box: f.box, pix: f.pix } }); this.think(); }
  /** the answer of room() says how every picture stands in the finished room; here come the pictures themselves → [{ v, pic }] for js/real-room.js */
  async round(turn, own) { const L = []; for (const q of turn || []) { const f = this.F.find(f => f.id === q.id), pic = own && own(q.id) || f && await f.pic; if (pic) L.push({ v: q.v, pic }); } return L; }
  think() { if (!this.W || this.done) return; if (this.thinking) { this.more = true; return; } this.more = false; this.thinking = true; this.W.postMessage({ op: 'think', all: this.places || 0 }); }
  /** the finished room out of everything → { draft, why } */
  room(o) { return new Promise(r => { if (!this.W) { r({ draft: null, why: 'few' }); return; } this.told = v => { this.told = null; r(v); }; this.W.postMessage({ op: 'room', o }); }); }
  /** lens or floor known better, or the phone counted anew: every record is put right */
  mend(f) { for (const q of this.F) { f(q); if (this.W && q.lab) this.W.postMessage({ op: 'mend', id: q.id, f: { R: q.R, fx: q.fx, fy: q.fy, p: q.p, turned: q.turned, marks: q.marks } }); } this.think(); }
  /** from the beginning, with the nets as they are */
  clear() { for (const f of this.F) if (f.img) f.img.width = 0; this.F = []; for (const q of this.wait) q[1].width = 0; this.wait = []; this.plan = null; this.count = 0; this.last = false; if (this.W) this.W.terminate(); this.W = null; this.thinking = this.more = false; }
  /** all pictures looked at */
  all() { return new Promise(r => { this.rest = () => { if (!this.wait.length && this.busy !== true) { this.rest = null; r(); } }; if (this.load.ready) this.run(); }); }
  end() { this.over = true; if (this.found) this.found(false); this.clear(); }
}

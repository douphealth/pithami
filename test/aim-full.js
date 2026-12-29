/* A living room full of furniture for the made-up WebXR phone (extras-fakexr.js + aim-real.js): two sofas, a low table, a plain floor. As on a real phone in the evening: no surface has enough pattern,
   so the phone finds none by itself, however long one waits. X.deep = true: it can tell the depth of the picture. X.see and X.put move it. For tests only. */
(() => {
  X.table = null; X.deep = false; X.full = true; X.guess = false; const base = Session.prototype.frame;
  /* boxes in cm: x, y, z from and to; the walls of F.room are planes that end at the ceiling */
  X.boxes = [[90, 60, 0, 330, 160, 45], [90, 60, 0, 330, 85, 85], [40, 200, 0, 130, 420, 45], [180, 200, 0, 290, 270, 38]]; window.XRRay = class { constructor(o, d) { this.origin = o; this.direction = d; } };
  const hit = (o, d) => { // the first thing on a line from o (cm, z up) in the direction d
    let best = d[2] < 0 ? -o[2] / d[2] : 1e9; const h = F.room ? F.room.h : 270; if (d[2] > 0) best = (h - o[2]) / d[2];
    if (F.room) F.room.P.forEach((a, i) => { const b = F.room.P[(i + 1) % F.room.P.length], v = [b[0] - a[0], b[1] - a[1]], k = d[0] * v[1] - d[1] * v[0]; if (Math.abs(k) < 1e-9) return; const w = [a[0] - o[0], a[1] - o[1]], t = (w[0] * v[1] - w[1] * v[0]) / k, s = (w[0] * d[1] - w[1] * d[0]) / k; if (t > 1 && s >= 0 && s <= 1 && t < best) best = t; });
    for (const q of X.boxes) { let lo = 1, hi = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < q[i] || o[i] > q[i + 3]) hi = -1; continue; } const a = (q[i] - o[i]) / d[i], b = (q[i + 3] - o[i]) / d[i]; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } if (lo < hi && lo < best) best = lo; } return best; };
  Session.prototype.frame = function () {
    const f = base.call(this), c = { ...X.cam }, a = X.axes(c), o = [c.x * 100, c.z * 100, (c.y - X.floor) * 100], world = v => [v[0], v[2], v[1]]; X.rays = X.rays || new Set();
    if (X.full) f.getHitTestResults = src => { X.rays.add(src && src.offsetRay ? 'side' : 'middle'); return []; };
    if (X.guess) { const g = f.getViewerPose; f.getViewerPose = r => { const p = g(r); return p && { ...p, emulatedPosition: true }; }; }
    f.getDepthInformation = view => { if (!X.deep) return null; X.depths = (X.depths || 0) + 1; const P = view.projectionMatrix, s = 1 + (Math.random() - 0.5) * 0.03; return { getDepthInMeters: (u, v) => { const x = (2 * u - 1) / P[0], y = (1 - 2 * v) / P[5], d = [0, 1, 2].map(i => a.r[i] * x + a.u[i] * y - a.b[i]); return hit(o, world(d)) / 100 * s * (1 + (Math.random() - 0.5) * 0.01); } }; }; return f;
  };
  /* the phone goes down and stands on the floor (the lens is 13.5 cm above its lower edge), and up again */
  X.stand = async (lens = 13.5, ms = 500) => { const from = X.high, t0 = performance.now(); X.before = from; await new Promise(done => { const go = () => { const k = Math.min(1, (performance.now() - t0) / ms); X.high = from + (lens / 100 - from) * k; X.cam = { ...X.cam, y: X.floor + X.high, pitch: X.cam.pitch * (1 - k) }; if (k < 1) setTimeout(go, 8); else setTimeout(done, 650); }; go(); }); };
  X.rise = () => { X.high = X.before; X.cam = { ...X.cam, y: X.floor + X.high }; };
})();

// Whole turns on one spot at several tilts, for the question "which turn gives the best room" (tilts.mjs) → out/tilt/
//   node tilt-render.mjs pics|nets room [spin]      24 pictures (every 15°) for every tilt in EL, as narrow as the phone's screen, 66° along the long side
//   blur12, blur24 …: only tilt -8, smeared sideways by so many dots of 500, as somebody who turns quickly gets it (26° a second and 1/30 s: 12 dots)
//   spin: the lens stays exactly where the panorama was taken, tilt -8 only: then the furniture stands where it stands (it is not painted on the walls), for boxes.mjs
// The nets' answers with the finder of things. The time of every net is written down as well. Rays as in cam-render.mjs.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { serve, open } from './chrome.mjs'; import { turn } from '../app/site/js/scan-geo.js';
const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp'), HERE = new URL('.', import.meta.url).pathname.slice(1), OUT = HERE + '../out/tilt/', RAD = Math.PI / 180; fs.mkdirSync(OUT, { recursive: true });
const nm = process.argv[3], SPIN = process.argv[4] === 'spin', BLUR = +(/^blur(\d+)$/.exec(process.argv[4] || '') || [0, 0])[1], EL = SPIN ? [-15] : BLUR ? [-8] : [20, 6, -8, -16, -25], LIST = OUT + nm + (SPIN ? '.spin' : BLUR ? '.blur' + BLUR : '') + '.json';
let sd = 23 + nm.length * 7919; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd());
const W = 500, H = 1083, fy = 0.5 / Math.tan(33 * RAD), fx = fy * H / W;
if (process.argv[2] === 'pics') {
  const T = JSON.parse(fs.readFileSync(HERE + '../app/test/pano/' + nm + '.json')), P = T.poly, n = P.length, PW = 8192, PH = 4096, px = await sharp(HERE + '../../data/photos/pano_' + nm + '.jpg', { limitInputPixels: false }).removeAlpha().raw().toBuffer(), items = [], y0 = 25 + nm.length * 9;
  for (let j = 0; j < EL.length; j++) for (let i = 0; i < 24; i++) {
    /* nobody turns like a machine: the tilt wanders slowly by about 3°, the bearing by 1.5° */
    const w = SPIN ? 0 : 1, yaw = y0 + i * 15 + w * 1.5 * g(), el = EL[j] + w * (2.2 * Math.sin(i / 24 * 6.283 * 2 + j) + 1.5 * g()), roll = w * 1.2 * g(), a = yaw * RAD, R = turn(a, el * RAD, roll * RAD), p = [w * (38 * Math.sin(a) + 2 * g()), w * (38 * Math.cos(a) + 2 * g()), 150 + w * (2 + 1.5 * g())], id = `${nm}_${SPIN ? 'spin' : BLUR ? 'blur' + BLUR : EL[j]}_${String(i).padStart(2, '0')}`, o = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = ((x + 0.5) / W - 0.5) / fx, v = (0.5 - (y + 0.5) / H) / fy, D = [R[0] * u + R[1] * v + R[2], R[3] * u + R[4] * v + R[5], R[6] * u + R[7] * v + R[8]]; let t = D[2] < 0 ? -p[2] / D[2] : (T.H - p[2]) / D[2];
      for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = D[0] * ey - D[1] * ex; if (Math.abs(det) < 1e-9) continue; const q = ((A[0] - p[0]) * ey - (A[1] - p[1]) * ex) / det; if (!(q > 1 && q < t)) continue; const w = ((A[0] - p[0]) * D[1] - (A[1] - p[1]) * D[0]) / det; if (w >= 0 && w <= 1) t = q; }
      const X = p[0] + D[0] * t, Y = p[1] + D[1] * t, Z = p[2] + D[2] * t - 150, c = ((Math.atan2(X, Y) / (2 * Math.PI) + 1) % 1) * PW - 0.5, r = (0.5 - Math.atan2(Z, Math.hypot(X, Y)) / Math.PI) * PH - 0.5, x0 = Math.floor(c), r0 = Math.max(0, Math.min(PH - 2, Math.floor(r))), f = c - x0, e = Math.max(0, Math.min(1, r - r0)), a0 = (x0 + PW) % PW, a1 = (x0 + 1) % PW;
      for (let j = 0; j < 3; j++) o[(y * W + x) * 3 + j] = (px[(r0 * PW + a0) * 3 + j] * (1 - f) + px[(r0 * PW + a1) * 3 + j] * f) * (1 - e) + (px[((r0 + 1) * PW + a0) * 3 + j] * (1 - f) + px[((r0 + 1) * PW + a1) * 3 + j] * f) * e;
    }
    if (BLUR) { const s = Buffer.from(o), h = BLUR >> 1; for (let y = 0; y < H; y++) for (let j = 0; j < 3; j++) { let sum = 0, n = 0; for (let x = -h; x < W; x++) { const a = x + h, b = x - h - 1; if (a < W) { sum += s[(y * W + a) * 3 + j]; n++; } if (b >= 0) { sum -= s[(y * W + b) * 3 + j]; n--; } if (x >= 0) o[(y * W + x) * 3 + j] = sum / n; } } }
    await sharp(o, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88 }).toFile(OUT + id + '.jpg'); items.push({ id, room: nm, t: EL[j], i, R, p, fx, fy, w: W, h: H, yaw, el, roll });
  }
  fs.writeFileSync(LIST, JSON.stringify(items)); console.log(nm, items.length);
} else {
  const S = await serve(), B = await open(), p = await B.newPage(); p.on('pageerror', e => console.log('!', e.message)); await p.goto(S.at + '/lab/cam.html'); const items = JSON.parse(fs.readFileSync(LIST)), t0 = Date.now(); let n = 0;
  try { for (const t of items) {
    if (t.dw && fs.existsSync(OUT + t.id + '.dep')) continue; if (Date.now() - t0 > 150000) break; n++;
    Object.assign(t, await p.evaluate(async (id, fx, find) => {
      const { brain } = await import('/app/js/brain.js'), { show } = await import('/app/js/scan.js'), i = new Image(); i.src = '/out/tilt/' + id + '.jpg'; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0);
      /* the time of each net, as its worker tells it */ if (!window.TIMES) { window.TIMES = []; const f = Worker.prototype.postMessage, ops = new Map(); Worker.prototype.postMessage = function (m, ...a) { if (m && m.op) { ops.set(m.id, m.op); if (!this.heard) { this.heard = true; this.addEventListener('message', e => { const d = e.data; if (d && d.out && typeof d.out.ms === 'number') TIMES.push([ops.get(d.id), d.out.ms]); }); } } return f.call(this, m, ...a); }; }
      TIMES.length = 0; const put = (e, b) => fetch('/save/tilt/' + id + e, { method: 'POST', body: b }), t0 = performance.now(), r = await show(brain, c, fx, { boxes: find }), all = performance.now() - t0; await put('.lab', r.lab); await put('.dep', r.dep); const ms = {}; for (const [k, v] of TIMES.slice(-3)) ms[k] = Math.round(v); return { dw: r.dw, dh: r.dh, S: Math.round(Math.sqrt(r.lab.length)), box: r.box, ms, all: Math.round(all), threads: brain.threads }; }, t.id, t.fx, SPIN || nm === 'lythwood_room'));
    fs.rmSync(OUT + t.id + '.jpg', { force: true }); // looked at: the picture itself is not needed any more
  } } finally { fs.writeFileSync(LIST, JSON.stringify(items)); await B.close(); S.s.close(); }
  const M = k => { const a = items.filter(t => t.ms && t.ms[k]).map(t => t.ms[k]).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }; console.log(nm, n, 'looked at,', items.filter(t => !t.dw).length, 'left,', ((Date.now() - t0) / 1000).toFixed(0) + ' s; middle ms: names', M('names'), 'deep', M('deep'), 'boxes', M('boxes'), 'threads', items[0].threads); process.exit(0);
}

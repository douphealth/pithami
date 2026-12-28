// Tracked photos as js/cam.js takes them on an Android phone, out of the measured panoramas, and what the app's own nets see in them → out/cam/
//   node cam-render.mjs pics [room]     the pictures (upright, as narrow as the screen of the phone: 1080 × 2340, 66° along the long side)
//   node cam-render.mjs nets [room]     the nets' answers, in headless Chrome with the app's own brain.js
//   … [room] ring                       instead: a whole turn on one spot, 12 pictures at eye level (el -6) and the two rows of js/scan.js (el 20 and -25, 12 each) → NAME.ring.json, for ring.mjs
// Every room has three starts (s0, s1: standing on one spot, s2: walking about 90 cm on the way). A start is: one look at the floor (k = -1), then a picture every 16° (k = 0 … 14).
// So that things shift as they do in a real room, every ray is first sent to the true walls, floor or ceiling and only then looked up in the panorama (taken 150 above the floor).
// Furniture is painted on the walls that way: its place cannot be judged with these pictures, only walls and height.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { serve, open } from './chrome.mjs'; import { turn } from '../app/site/js/scan-geo.js';
const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp'), HERE = new URL('.', import.meta.url).pathname.slice(1), OUT = HERE + '../out/cam/', RAD = Math.PI / 180; fs.mkdirSync(OUT, { recursive: true });
const NAMES = ['hotel_room', 'lebombo', 'lythwood_lounge', 'lythwood_room', 'small_empty_house'].filter(n => !process.argv[3] || n.includes(process.argv[3]));
let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd());
const RING = process.argv[4] === 'ring', LIST = nm => OUT + nm + (RING ? '.ring' : '') + '.json';
const W = 500, H = 1083, fy = 0.5 / Math.tan(33 * RAD), fx = fy * H / W;

if (process.argv[2] === 'pics') for (const nm of NAMES) {
  const T = JSON.parse(fs.readFileSync(HERE + '../app/test/pano/' + nm + '.json')), P = T.poly, n = P.length, PW = 8192, PH = 4096, px = await sharp(HERE + '../../data/photos/pano_' + nm + '.jpg', { limitInputPixels: false }).removeAlpha().raw().toBuffer(), items = [];
  sd = 11 + nm.length * 7919;
  for (let s = 0; s < (RING ? 1 : 3); s++) {
    const y0 = 25 + s * 117 + nm.length * 9, dir = s === 1 ? -1 : 1, eye = [150, 144, 157][s]; let sway = [0, 0];
    for (let k = RING ? 0 : -1; k < (RING ? 36 : 15); k++) {
      const yaw = RING ? y0 + (k % 12 + (k >= 24 ? 0.5 : 0)) * 30 + 2 * g() : y0 + dir * Math.max(0, k) * 16 + 1.5 * g(), el = RING ? [-6, 20, -25][k / 12 | 0] + 2 * g() : k < 0 ? -40 : -8 + 3 * g(), roll = 1.2 * g(), R = turn(yaw * RAD, el * RAD, roll * RAD), a = yaw * RAD; sway = sway.map(v => v * 0.8 + 1.5 * g());
      const walk = s === 2 ? Math.max(0, k) / 14 : 0, p = [sway[0] + 38 * Math.sin(a) + 75 * walk, sway[1] + 38 * Math.cos(a) + 50 * walk, eye + 1.5 * g()], id = `${nm}_${RING ? 'ring' : s}_${String(k + 1).padStart(2, '0')}`;
      const o = Buffer.alloc(W * H * 3);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = ((x + 0.5) / W - 0.5) / fx, v = (0.5 - (y + 0.5) / H) / fy, D = [R[0] * u + R[1] * v + R[2], R[3] * u + R[4] * v + R[5], R[6] * u + R[7] * v + R[8]]; let t = D[2] < 0 ? -p[2] / D[2] : (T.H - p[2]) / D[2];
        for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = D[0] * ey - D[1] * ex; if (Math.abs(det) < 1e-9) continue; const q = ((A[0] - p[0]) * ey - (A[1] - p[1]) * ex) / det; if (!(q > 1 && q < t)) continue; const w = ((A[0] - p[0]) * D[1] - (A[1] - p[1]) * D[0]) / det; if (w >= 0 && w <= 1) t = q; }
        const X = p[0] + D[0] * t, Y = p[1] + D[1] * t, Z = p[2] + D[2] * t - 150, c = ((Math.atan2(X, Y) / (2 * Math.PI) + 1) % 1) * PW - 0.5, r = (0.5 - Math.atan2(Z, Math.hypot(X, Y)) / Math.PI) * PH - 0.5, x0 = Math.floor(c), r0 = Math.max(0, Math.min(PH - 2, Math.floor(r))), f = c - x0, e = Math.max(0, Math.min(1, r - r0)), a0 = (x0 + PW) % PW, a1 = (x0 + 1) % PW;
        for (let j = 0; j < 3; j++) o[(y * W + x) * 3 + j] = (px[(r0 * PW + a0) * 3 + j] * (1 - f) + px[(r0 * PW + a1) * 3 + j] * f) * (1 - e) + (px[((r0 + 1) * PW + a0) * 3 + j] * (1 - f) + px[((r0 + 1) * PW + a1) * 3 + j] * f) * e;
      }
      await sharp(o, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 90 }).toFile(OUT + id + '.jpg'); items.push({ id, room: nm, s, k, R, p, fx, fy, w: W, h: H, yaw, el, roll });
    }
  }
  fs.writeFileSync(LIST(nm), JSON.stringify(items)); console.log(nm, items.length);
}

if (process.argv[2] === 'nets') {
  const S = await serve(), B = await open(), p = await B.newPage(); p.on('pageerror', e => console.log('!', e.message)); await p.goto(S.at + '/lab/cam.html');
  for (const nm of NAMES) {
    const items = JSON.parse(fs.readFileSync(LIST(nm))), t0 = Date.now(); let n = 0;
    for (const t of items) {
      if (fs.existsSync(OUT + t.id + '.dep') && t.dw) continue; if (Date.now() - t0 > 100000) break; n++;
      const q = await p.evaluate(async (id, fx, first) => {
        const { brain } = await import('/app/js/brain.js'), { show } = await import('/app/js/scan.js'), i = new Image(); i.src = '/out/cam/' + id + '.jpg'; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0);
        const put = (e, b) => fetch('/save/cam/' + id + e, { method: 'POST', body: b }), r = await show(brain, c, fx), t0 = performance.now(); await put('.lab', r.lab); await put('.dep', r.dep); const o = { dw: r.dw, dh: r.dh, S: Math.round(Math.sqrt(r.lab.length)), ms: performance.now() - t0 };
        if (first) { const f = await show(brain, c, fx, { fine: true }); await put('.flab', f.lab); await put('.fdep', f.dep); o.fw = f.dw; o.fh = f.dh; } return o; }, t.id, t.fx, t.k === 0 && !RING);
      Object.assign(t, q);
    }
    fs.writeFileSync(LIST(nm), JSON.stringify(items)); console.log(nm, n, 'looked at,', items.filter(t => !t.dw).length, 'left', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  await B.close(); S.s.close(); process.exit(0);
}

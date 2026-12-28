// photos → saved net answers (label map + softmax of a few groups, metric depth, DA3 depth + focal), so that the geometry can be tried in node
// node infer.mjs nyu | pano
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { serve, open } from './chrome.mjs';
const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp');
const ROOT = new URL('..', import.meta.url).pathname.slice(1), what = process.argv[2], OUT = ROOT + 'out/' + what + '/'; fs.mkdirSync(OUT, { recursive: true });
const nets = (process.argv[3] || 'seg,dav2,da3').split(',');
const M = [0.485, 0.456, 0.406], D = [0.229, 0.224, 0.225];
async function chw(img, w, h) { const b = await sharp(img).resize(w, h, { fit: 'fill', kernel: 'cubic' }).removeAlpha().raw().toBuffer(); const x = new Float32Array(3 * w * h); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) x[c * w * h + i] = (b[i * 3 + c] / 255 - M[c]) / D[c]; return x; }
const items = []; // {id, img, w, h, f}
if (what === 'nyu') for (const f of fs.readdirSync(ROOT + 'photos/nyu').filter(f => f.endsWith('.jpg'))) items.push({ id: f.slice(0, 3), img: ROOT + 'photos/nyu/' + f, w: 608, h: 448, f: 518.8 });
if (what.startsWith('pano')) { const two = what === 'pano2';
  // turn round once: 12 views upright 3:4 like a phone (long side 66 deg), level and with a tilt that changes a little
  const RAD = Math.PI / 180, W = 480, H = 640, f = 640 / 2 / Math.tan(33.5 * RAD);
  for (const p of fs.readdirSync(ROOT + 'photos').filter(f => f.startsWith('pano_'))) {
    const r = await sharp(ROOT + 'photos/' + p, { limitInputPixels: false }).resize(4096, 2048).removeAlpha().raw().toBuffer(), PW = 4096, PH = 2048; fs.mkdirSync(OUT, { recursive: true });
    for (let k = 0; k < (two ? 20 : 12); k++) {
      const yaw = two ? k % 10 * 36 + (k > 9 ? 14 : 0) : k * 30, pitch = (two ? (k > 9 ? -25 : 20) : 0) + [0, 3, -4, 2, -2, 5, -5, 1, 4, -3, 0, -1][k % 12], roll = [0, 1, -1, 2, 0, -2, 1, 0, -1, 2, -2, 1][k % 12]; const o = Buffer.alloc(W * H * 3);
      const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), spp = Math.sin(pitch * RAD), cr = Math.cos(roll * RAD), sr = Math.sin(roll * RAD);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const a = (x + .5 - W / 2) / f, b = -(y + .5 - H / 2) / f, X = a * cr - b * sr, Y = a * sr + b * cr; // roll
        const fw = cp - Y * spp, up = spp + Y * cp; const e = sy * fw + cy * X, n = cy * fw - sy * X; // yaw clockwise from north
        const u = ((Math.atan2(e, n) / (2 * Math.PI) + 1) % 1) * PW - .5, v = (0.5 - Math.atan2(up, Math.hypot(e, n)) / Math.PI) * PH - .5; const x0 = Math.floor(u), y0 = Math.max(0, Math.min(PH - 2, Math.floor(v))), fx = u - x0, fy = Math.max(0, Math.min(1, v - y0)), a0 = (x0 + PW) % PW, a1 = (x0 + 1) % PW;
        for (let c = 0; c < 3; c++) o[(y * W + x) * 3 + c] = (r[(y0 * PW + a0) * 3 + c] * (1 - fx) + r[(y0 * PW + a1) * 3 + c] * fx) * (1 - fy) + (r[((y0 + 1) * PW + a0) * 3 + c] * (1 - fx) + r[((y0 + 1) * PW + a1) * 3 + c] * fx) * fy;
      }
      const id = p.slice(5, -4) + '_' + String(k).padStart(2, '0'); await sharp(o, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88 }).toFile(OUT + id + '.jpg'); items.push({ id, img: OUT + id + '.jpg', w: W, h: H, f, yaw, pitch, roll });
    }
  }
}
fs.writeFileSync(OUT + 'items.json', JSON.stringify(items));
const S = await serve(), B = await open(), p = await B.newPage(); p.on('pageerror', e => console.log('!', e.message));
await p.goto(S.at + '/lab/lab.html'); await p.waitForFunction('window.ready'); await p.evaluate(() => call('start', { threads: 4 }));
await p.evaluate(() => { window.go = async (id, net, dims, what) => { const x = new Float32Array(await (await fetch('/out/' + what + '/in.f32')).arrayBuffer()); const r = await call('run', { x, dims, out: net === 'seg' ? null : ['predicted_depth', 'intrinsics'] }); const put = (n, a) => fetch('/save/' + what + '/' + id + '.' + n, { method: 'POST', body: a });
  if (net === 'seg') { const v = Object.values(r.R)[0].v, N = 512 * 512, lab = new Uint8Array(N), best = new Float32Array(N).fill(-1e9); for (let c = 0; c < 150; c++) for (let i = 0, o = c * N; i < N; i++) if (v[o + i] > best[i]) { best[i] = v[o + i]; lab[i] = c; } await put('lab', lab); } else { await put(net, r.R.predicted_depth.v); if (r.R.intrinsics) await put('k', r.R.intrinsics.v); } return r.ms; }; });
const file = { seg: ['/models/pp-mobileseg-b/pp-mobileseg-base.onnx'], dav2: ['/models/dav2-metric-indoor-s/model.onnx'], da3: ['/models/da3-small/model.onnx', '/models/da3-small/model.onnx_data'] };
for (const net of nets) {
  const t = Date.now(); await p.evaluate((u, d) => call('load', { url: u, data: d }), ...file[net]); let ms = 0;
  for (const it of items) {
    let w = 512, h = 512; if (net !== 'seg') { const s = (net === 'da3' ? 364 : 392) / Math.max(it.w, it.h); w = Math.round(it.w * s / 14) * 14; h = Math.round(it.h * s / 14) * 14; }
    fs.writeFileSync(OUT + 'in.f32', Buffer.from((await chw(it.img, w, h)).buffer)); const d = net === 'da3' ? [1, 1, 3, h, w] : [1, 3, h, w]; ms += await p.evaluate((a, b, c, e) => go(a, b, c, e), it.id, net, d, what);
    if (net !== 'seg') it[net] = [w, h];
  }
  console.log(net, items.length, 'pictures', (ms / items.length | 0) + ' ms each,', ((Date.now() - t) / 1000).toFixed(0) + ' s');
}
fs.writeFileSync(OUT + 'items.json', JSON.stringify(items)); fs.rmSync(OUT + 'in.f32', { force: true });
await B.close(); S.s.close(); process.exit(0);

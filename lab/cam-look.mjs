// node cam-look.mjs id id … : the true walls and the names drawn over tracked photos → lab/cam-look.jpg
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { see, FLOOR, CEIL, WALLISH } from '../app/site/js/scan-geo.js';
const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp'), HERE = new URL('.', import.meta.url).pathname.slice(1), O = HERE + '../out/cam/', out = [];
for (const id of process.argv.slice(2)) {
  const nm = id.slice(0, -5), t = JSON.parse(fs.readFileSync(O + nm + '.json')).find(q => q.id === id), T = JSON.parse(fs.readFileSync(HERE + '../app/test/pano/' + nm + '.json')), lab = fs.readFileSync(O + id + '.lab'), S = t.S, w = 400, h = Math.round(400 * t.h / t.w), F = { R: t.R, fx: t.fx, fy: t.fy };
  let s = ''; const line = (a, b, col) => { let d = '', on = false; for (let i = 0; i <= 60; i++) { const q = see(F, ...a.map((v, j) => v + (b[j] - v) * i / 60 - t.p[j])); if (q) { d += (on ? 'L' : 'M') + (q[0] * w).toFixed(1) + ' ' + (q[1] * h).toFixed(1); on = true; } else on = false; } if (d) s += `<path d="${d}" stroke="${col}" stroke-width="2" fill="none"/>`; };
  T.poly.forEach((p, i) => { const q = T.poly[(i + 1) % T.poly.length]; line([...p, 0], [...q, 0], '#0f0'); line([...p, T.H], [...q, T.H], '#0ff'); line([...p, 0], [...p, T.H], '#ff0'); });
  const m = Buffer.alloc(S * S * 4); for (let i = 0; i < S * S; i++) { const l = lab[i], c = FLOOR[l] ? [255, 80, 0] : CEIL[l] ? [160, 0, 255] : WALLISH[l] ? [0, 0, 0] : [0, 90, 255]; m[i * 4] = c[0]; m[i * 4 + 1] = c[1]; m[i * 4 + 2] = c[2]; m[i * 4 + 3] = WALLISH[l] ? 0 : 90; }
  out.push(await sharp(await sharp(O + id + '.jpg').resize(w, h).toBuffer()).composite([{ input: await sharp(m, { raw: { width: S, height: S, channels: 4 } }).resize(w, h, { fit: 'fill' }).png().toBuffer() }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${s}</svg>`) }]).jpeg().toBuffer());
}
await sharp({ create: { width: 404 * out.length, height: 870, channels: 3, background: '#fff' } }).composite(out.map((b, i) => ({ input: b, left: i * 404, top: 0 }))).jpeg({ quality: 80 }).toFile(HERE + 'cam-look.jpg');

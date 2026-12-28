/* node scan-pano.mjs : makes the rooms for the tests out of the panoramas (test/pano/: NAME.jpg 4096 × 2048, NAME.names.png the names as grey values, NAME.json the outline that belongs to it).
   The names come from the net's answers for twenty pictures of each panorama (../../../pi5/out/pano2), the outline from scan-geo.js on exactly these. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { outline, turn, see } from '../site/js/scan-geo.js';
const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp'), HERE = path.dirname(fileURLToPath(import.meta.url)), M = path.resolve(HERE, '../../../pi5'), O = M + '/out/pano2/', OUT = HERE + '/pano/', RAD = Math.PI / 180; fs.mkdirSync(OUT, { recursive: true });
/* name of the net → grey value in the coded picture; scan-brain.js turns it back */
export const CODE = { 5: 240, 0: 176, 8: 208, 3: 30, 14: 112, 7: 72, 10: 144 };
const kin = c => c === 5 ? 5 : [3, 28, 6, 11, 13, 29, 52].includes(c) ? 3 : [14, 58].includes(c) ? 14 : c === 8 ? 8 : [0, 1, 2, 4, 18, 22, 25, 27, 42, 43, 63, 89, 100, 123, 130, 134, 143, 144, 145, 146, 147, 148, 149].includes(c) ? 0 : [10, 24, 35, 44, 49, 50, 55, 62, 99].includes(c) ? 10 : [36, 82, 85, 139].includes(c) ? 5 : 7;
const it = JSON.parse(fs.readFileSync(O + 'items.json'));
for (const nm of [...new Set(it.map(t => t.id.slice(0, -3)))]) {
  const F = it.filter(t => t.id.startsWith(nm + '_')).map(t => ({ W: 512, H: 512, lab: fs.readFileSync(O + t.id + '.lab'), fx: t.f / t.w, fy: t.f / t.h, R: turn(t.yaw * RAD, t.pitch * RAD, t.roll * RAD), p: [0, 0, 150] })), r = outline(F, { sd: { arm: 0 } });
  fs.writeFileSync(OUT + nm + '.json', JSON.stringify({ poly: r.poly.map(p => p.map(v => +v.toFixed(1))), H: +r.H.toFixed(1), cover: r.cover }));
  await sharp(M + '/photos/pano_' + nm + '.jpg', { limitInputPixels: false }).resize(4096, 2048).jpeg({ quality: 86 }).toFile(OUT + nm + '.jpg');
  const W = 2048, H = 1024, b = Buffer.alloc(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (x + 0.5) / W * 2 * Math.PI, e = (0.5 - (y + 0.5) / H) * Math.PI, d = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; let c = e > 0 ? 5 : 3, bd = 9; for (const f of F) { const q = see(f, ...d); if (!q) continue; const k = Math.max(Math.abs(q[0] - 0.5), Math.abs(q[1] - 0.5)); if (k < bd) { bd = k; c = f.lab[(q[1] * 512 | 0) * 512 + (q[0] * 512 | 0)]; } } b[y * W + x] = CODE[kin(c)]; }
  await sharp(b, { raw: { width: W, height: H, channels: 1 } }).png().toFile(OUT + nm + '.names.png'); console.log(nm, 'H', r.H.toFixed(0), r.poly.map((p, i) => { const q = r.poly[(i + 1) % r.poly.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]).toFixed(0); }).join(' '));
}

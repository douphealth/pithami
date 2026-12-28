// the outline out of the twelve pictures of each panorama; drawn over the panorama and as a plan
import fs from 'node:fs'; import { createRequire } from 'node:module'; const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp');
import { outline, turn } from '../app/site/js/scan-geo.js';
const ROOT = new URL('..', import.meta.url).pathname.slice(1), set = process.argv[2] || 'pano', O = ROOT + 'out/' + set + '/', it = JSON.parse(fs.readFileSync(O + 'items.json')), RAD = Math.PI / 180;
const names = [...new Set(it.map(t => t.id.slice(0, -3)))]; const PW = 1800, PH = 900, strips = [];
for (const nm of names) {
  const F = it.filter(t => t.id.startsWith(nm + '_')).map(t => ({ id: t.id, W: 512, H: 512, lab: fs.readFileSync(O + t.id + '.lab'), fx: t.f / t.w, fy: t.f / t.h, R: turn(t.yaw * RAD, t.pitch * RAD, t.roll * RAD), p: [0, 0, 150] }));
  const t0 = performance.now(), r = outline(F, { sd: { arm: 0 } }), ms = performance.now() - t0 | 0;
  let svg = '', plan = '';
  if (r.ok) {
    const n = r.poly.length, L = r.poly.map((p, i) => { const q = r.poly[(i + 1) % n]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
    console.log(nm, ms + 'ms', 'H', r.H.toFixed(0), 'tilt', (r.M.tilt / RAD).toFixed(2), 'walls', L.map((l, i) => l.toFixed(0) + '±' + r.err[i].toFixed(0)).join(' '), 'cover', r.cover.toFixed(2));
    const at = (x, y, z) => [((Math.atan2(x, y) / (2 * Math.PI) + 1) % 1) * PW, (0.5 - Math.atan2(z - 150, Math.hypot(x, y)) / Math.PI) * PH];
    for (let i = 0; i < n; i++) { const a = r.poly[i], b = r.poly[(i + 1) % n]; for (const z of [0, r.H]) { let pr = null; for (let s = 0; s <= 40; s++) { const q = at(a[0] + (b[0] - a[0]) * s / 40, a[1] + (b[1] - a[1]) * s / 40, z); if (pr && Math.abs(q[0] - pr[0]) < PW / 2) svg += `<path d="M${pr}L${q}" stroke="#0f0" stroke-width="2"/>`; pr = q; } } const p = at(...a, 0), q = at(...a, r.H); svg += `<path d="M${p}L${q}" stroke="#ff0" stroke-width="2"/>`; }
    const X = r.poly.map(p => p[0]), Y = r.poly.map(p => p[1]), s = 420 / Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)), px = x => 40 + (x - Math.min(...X)) * s, py = y => 40 + (Math.max(...Y) - y) * s;
    plan = `<path d="M${r.poly.map(p => px(p[0]) + ' ' + py(p[1])).join('L')}Z" fill="#fff8e8" stroke="#333" stroke-width="4"/><circle cx="${px(0)}" cy="${py(0)}" r="6" fill="red"/>` + r.poly.map((p, i) => { const q = r.poly[(i + 1) % n]; return `<text x="${(px(p[0]) + px(q[0])) / 2}" y="${(py(p[1]) + py(q[1])) / 2}" font-size="20" fill="#c00">${L[i].toFixed(0)}</text>`; }).join('');
  } else console.log(nm, 'no:', r.why);
  for (const e of r.E || []) { const x = ((e.az / (2 * Math.PI) + 2) % 1) * PW, y = (0.5 - e.el / Math.PI) * PH; svg += `<circle cx="${x}" cy="${y}" r="${1 + 2 * e.w}" fill="${e.up ? '#f0f' : '#0ff'}"/>`; }
  const bg = await sharp(ROOT + 'photos/pano_' + nm + '.jpg', { limitInputPixels: false }).resize(PW, PH).toBuffer();
  strips.push(await sharp({ create: { width: PW + 520, height: PH - 180, channels: 3, background: '#fff' } }).composite([{ input: await sharp(bg).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}" fill="none">${svg}</svg>`) }]).png().toBuffer().then(b => sharp(b).extract({ left: 0, top: 90, width: PW, height: PH - 180 }).toBuffer()), left: 0, top: 0 }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="510" height="520">${plan}</svg>`), left: PW + 5, top: 40 }]).jpeg({ quality: 80 }).toBuffer());
}
await sharp({ create: { width: PW + 520, height: strips.length * (PH - 170), channels: 3, background: '#fff' } }).composite(strips.map((b, i) => ({ input: b, left: 0, top: i * (PH - 170) }))).jpeg({ quality: 78 }).toFile(ROOT + 'lab/try-' + set + '.jpg');

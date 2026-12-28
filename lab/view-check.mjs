// lengths on the photo (view.js) against the true depth: node view-check.mjs   (NYU)
import fs from 'node:fs'; import { createRequire } from 'node:module'; const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp');
import { photo } from '../app/site/js/scan-photo.js'; import * as SW from '../app/site/js/snap-worker.js'; import { viewOf, gap, to, spot } from '../app/site/js/view.js';
const D = new URL('../../data/', import.meta.url).pathname.slice(1), O = D + 'out/nyu/', PH = D + 'photos/nyu/', it = JSON.parse(fs.readFileSync(O + 'items.json')), F32 = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const half = u => { const s = u & 32768 ? -1 : 1, e = u >> 10 & 31, m = u & 1023; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * m / 1024); }, q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, p * a.length | 0)] : NaN; };
const all = []; let seed = 3; const rnd = () => { seed = Math.imul(seed, 1664525) + 1013904223 | 0; return (seed >>> 8) / 16777216; };
for (const t of it.slice(0, +(process.argv[2] || 12))) {
  const im = sharp(PH + t.id + '.jpg'), { width: w, height: h } = await im.metadata(), k = 1000 / w, raw = await im.resize(1000, Math.round(h * k)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), f = 518.8 / w, L = SW.look(new Uint8ClampedArray(raw.data), raw.info.width, raw.info.height, f), dep = F32(O + t.id + '.dav2').map(v => v * 0.776);
  const r = photo({ lab: fs.readFileSync(O + t.id + '.lab'), W: 512, H: 512, dep, dw: t.dav2[0], dh: t.dav2[1], w, h, f, f0: f, D: L.D, X: L.X.slice(0, 2).map(x => x.q) }); if (!r.ok) { console.log(t.id, 'no'); continue; }
  const v = viewOf(r, w, h), room = { poly: r.draft.poly, h: r.draft.h }, tb = fs.readFileSync(PH + t.id + '.f16'), z = (u, y) => half(tb.readUInt16LE(((y * h | 0) * w + (u * w | 0)) * 2)) * 100, E = [];
  const P = spot(v, 0.4, 0.6), back = to(v, ...P); if (Math.hypot(back[0] - 0.4, back[1] - 0.6) > 1e-6) console.log('to() and spot() do not agree');
  for (let i = 0; i < 400; i++) { const a = [0.06 + 0.88 * rnd(), 0.06 + 0.88 * rnd()], b = [0.06 + 0.88 * rnd(), 0.06 + 0.88 * rnd()], za = z(...a), zb = z(...b); if (!(za > 40 && zb > 40 && za < 900 && zb < 900)) continue; const c = ([u, y], d) => [(u - 0.5) / f * d, (0.5 - y) * h / w / f * d, d], A = c(a, za), B = c(b, zb), T = Math.hypot(...A.map((e, j) => e - B[j])); if (T < 60) continue; const g = gap(v, a, b, room); if (g) E.push(g.cm / T); }
  const s = q(E, 0.5); all.push(...E.map(e => Math.abs(e - 1))); console.log(t.id, 'fit', v.fit.toFixed(3), 'lengths x' + s.toFixed(3), 'spread', (q(E.map(e => Math.abs(e / s - 1)), 0.5) * 100).toFixed(1) + '%');
}
console.log('one length on the photo is off by: middle', (q(all, 0.5) * 100).toFixed(1) + '%', '9 of 10 below', (q(all, 0.9) * 100).toFixed(1) + '%');

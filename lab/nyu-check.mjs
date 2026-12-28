// how far off are the nets' metres in real rooms? truth = Kinect depth
import fs from 'node:fs'; const ROOT = new URL('..', import.meta.url).pathname.slice(1), O = ROOT + 'out/nyu/', it = JSON.parse(fs.readFileSync(O + 'items.json'));
const f16 = h => { const s = h & 0x8000 ? -1 : 1, e = h >> 10 & 31, m = h & 1023; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], F = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const R = {};
for (const t of it) {
  const b = fs.readFileSync(ROOT + 'photos/nyu/' + t.id + '.f16'), T = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), W = 608, H = 448; let line = t.id;
  for (const n of ['dav2', 'da3']) {
    if (!t[n]) continue; const [w, h] = t[n], d = F(O + t.id + '.' + n), q = [], e = [], pr = [], tr = [];
    for (let y = 8; y < H; y += 6) for (let x = 8; x < W; x += 6) { const z = f16(T[y * W + x]); if (!(z > .4 && z < 9.5)) continue; const v = d[Math.min(h - 1, Math.floor((y + .5) / H * h)) * w + Math.min(w - 1, Math.floor((x + .5) / W * w))]; q.push(z / v); pr.push(v); tr.push(z); }
    const s = med(q); for (let i = 0; i < pr.length; i++) e.push(Math.abs(pr[i] * s / tr[i] - 1)); (R[n] ??= []).push([s, med(e), e.reduce((a, b) => a + b) / e.length]); line += `  ${n} scale ${s.toFixed(2)} shape err ${(100 * med(e)).toFixed(1)}%`;
  }
  if (fs.existsSync(O + t.id + '.k')) { const k = F(O + t.id + '.k'), f = k[0] / t.da3[0] * 608; (R.f ??= []).push(f / 518.8); line += `  focal ×${(f / 518.8).toFixed(2)}`; } console.log(line);
}
for (const n of ['dav2', 'da3']) { const s = R[n].map(r => r[0]), m = med(s); console.log(n, 'median scale', m.toFixed(3), 'spread (middle, 90%) of |scale/median-1|', med(s.map(v => Math.abs(v / m - 1))).toFixed(3), s.map(v => Math.abs(v / m - 1)).sort((a, b) => a - b)[Math.floor(s.length * .9)].toFixed(3), 'shape error middle', med(R[n].map(r => r[1])).toFixed(3)); }
if (R.f) console.log('focal ratio median', med(R.f).toFixed(3), 'worst', Math.min(...R.f).toFixed(2), Math.max(...R.f).toFixed(2));

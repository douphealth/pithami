// single samples out of plain tar files by byte range: photo + true depth
import fs from 'node:fs'; import { createRequire } from 'node:module';
const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp');
const P = process.argv[2], OUT = P + '/photos/nyu'; fs.mkdirSync(OUT, { recursive: true });
let seed = 5; const rnd = () => { seed = Math.imul(seed, 1664525) + 1013904223 | 0; return (seed >>> 8) / 16777216; };
const C = 1500000; let used = 0; const jobs = [];
for (let i = 0; i < 24; i++) jobs.push([i % 12, Math.floor(rnd() * (740e6 - C) / 512) * 512]);
async function one(job, i) {
  const s = job[0], off = job[1];
  const u = `https://huggingface.co/datasets/adams-story/nyu-depthv2-wds/resolve/main/nyu-depth-train-${String(s).padStart(5, '0')}.tar`;
  const r = await fetch(u, { headers: { range: `bytes=${off}-${off + C - 1}`, 'user-agent': 'tool-check/1.0' } });
  if (r.status !== 206) return console.log(i, 'status', r.status);
  const b = Buffer.from(await r.arrayBuffer()); used += b.length; const S = {};
  for (let p = 0; p + 512 < b.length;) {
    if (b.toString('latin1', p + 257, p + 262) !== 'ustar') { p += 512; continue; }
    let name = b.toString('latin1', p, p + 100); name = name.slice(0, name.indexOf('\0') < 0 ? 100 : name.indexOf('\0'));
    const size = parseInt(b.toString('latin1', p + 124, p + 136).replaceAll('\0', '').trim(), 8);
    if (!(size >= 0) || p + 512 + size > b.length) break;
    const k = name.split('.')[0], e = name.slice(k.length + 1);
    (S[k] ??= {})[e] = b.subarray(p + 512, p + 512 + size); p += 512 + Math.ceil(size / 512) * 512;
  }
  const k = Object.keys(S).find(k => S[k].jpg && S[k]['depth.npy']);
  if (!k) return console.log(i, 'nothing whole', Object.keys(S).map(k => k + ':' + Object.keys(S[k])).join(' '));
  const n = S[k]['depth.npy'], hl = n.readUInt16LE(8), h = n.toString('latin1', 10, 10 + hl);
  const id = 'n' + String(i).padStart(2, '0');
  fs.writeFileSync(`${OUT}/${id}.jpg`, S[k].jpg); fs.writeFileSync(`${OUT}/${id}.f16`, n.subarray(10 + hl));
  if (i < 2) console.log(id, k, h.trim(), S[k].jpg.length);
}
for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map((j, k) => one(j, i + k).catch(e => console.log(i + k, e.message))));
console.log('MB', (used / 1e6).toFixed(1));
const L = fs.readdirSync(OUT).filter(f => f.endsWith('.jpg'));
const im = await Promise.all(L.map(f => sharp(OUT + '/' + f).resize(256, 192).toBuffer()));
await sharp({ create: { width: 6 * 260, height: Math.ceil(L.length / 6) * 196, channels: 3, background: '#fff' } }).composite(im.map((b, i) => ({ input: b, left: i % 6 * 260, top: (i / 6 | 0) * 196 }))).jpeg({ quality: 80 }).toFile(P + '/lab/nyu.jpg');

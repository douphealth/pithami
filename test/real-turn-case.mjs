/* A whole turn as a case for the browser tests of "as it is": node real-turn-case.mjs lythwood_room-hold-7   → real-cases/<name>.json and <name>-<i>.jpg
   Needs lab/turn-kit.mjs (the pictures are taken again from the panorama). */
import fs from 'node:fs'; import { round } from '../../lab/turn-kit.mjs'; import { sharp } from '../../lab/real-kit.mjs';
const OUT = new URL('real-cases/', import.meta.url), b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
for (const id of process.argv[2].split(',')) {
  const q = await round(id), L = []; for (const [i, { v, img }] of q.V.entries()) { const { dep, lab, ...rest } = v; L.push({ ...rest, dep: b64(Uint16Array.from(dep, d => Math.min(65535, Math.round(d * 20)))), lab: b64(Uint8Array.from(lab)) }); await sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.length), { raw: { width: img.w, height: img.h, channels: 4 } }).removeAlpha().jpeg({ quality: 88 }).toFile(new URL(id + '-' + i + '.jpg', OUT).pathname.slice(1)); }
  fs.writeFileSync(new URL(id + '.json', OUT), JSON.stringify({ views: L, draft: q.draft })); console.log(id, L.length, 'pictures written');
}

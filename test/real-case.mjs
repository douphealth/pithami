/* One measured photo as a case for the browser tests of "as it is": node real-case.mjs id[,id]   → real-cases/<id>.json and .jpg
   Needs the test pictures of the lab (pi6/data) and lab/real-kit.mjs; the cases that are there are enough for real-app.mjs. */
import fs from 'node:fs'; import { one, sharp } from '../../lab/real-kit.mjs';
const OUT = new URL('real-cases/', import.meta.url); fs.mkdirSync(OUT, { recursive: true }); const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
for (const id of process.argv[2].split(',')) {
  const q = await one(id), v = q.v, dep = Uint16Array.from(v.dep, d => Math.min(65535, Math.round(d * 20))), { dep: a, lab: b, ...rest } = v; void a; void b;
  fs.writeFileSync(new URL(id + '.json', OUT), JSON.stringify({ v: { ...rest, dep: b64(dep), lab: b64(v.lab) }, draft: q.draft })); await sharp(Buffer.from(q.img.data.buffer, q.img.data.byteOffset, q.img.data.length), { raw: { width: q.img.w, height: q.img.h, channels: 4 } }).removeAlpha().jpeg({ quality: 88 }).toFile(new URL(id + '.jpg', OUT).pathname.slice(1)); console.log(id, 'written');
}

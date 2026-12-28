// node brain-pack.mjs [only=boxes] [size=s|m] [names=8] [deep=8] [boxes=8] [--out dir]
// Turns the three ONNX files into the small packed form that js/brain-worker.js reads, and writes js/brain-files.js.
//   head   the ONNX file itself with every large table of numbers taken out (it points to "w" instead)
//   parts  the tables: rounded to n bits, one scale per row, then deflated
// form of a table in the list: [bytes from where in "w", count, kind, rows, bits]   kind 0 = 32-bit as is, 1 = 16-bit float, 2 = rounded
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, '../site'), M = 'C:/Users/Papal/claude-tools/models/';
const arg = n => (process.argv.find(a => a.startsWith(n + '=')) || '').split('=')[1], OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : SITE;
const PART = 8e6; // a broken connection loses at most one part
const W15 = 'C:/Users/Papal/claude-tools/pkg/ort/node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm';

// ---- protobuf, only as much as is needed
const varint = (b, p) => { let v = 0, s = 1; for (; ;) { const c = b[p++]; v += (c & 127) * s; if (c < 128) return [v, p]; s *= 128; } };
const num = v => { const o = []; while (v > 127) { o.push(v % 128 | 128); v = Math.floor(v / 128); } o.push(v); return Buffer.from(o); };
function* walk(b, p, end) { while (p < end) { const at = p; let t; [t, p] = varint(b, p); const f = Math.floor(t / 8), w = t & 7; let a = p, z; if (w === 0) { [a, z] = varint(b, p); yield { f, w, v: a, at, to: z }; p = z; continue; } if (w === 2) { let n; [n, a] = varint(b, p); z = a + n; } else z = p + (w === 1 ? 8 : 4); yield { f, w, a, z, at, to: z }; p = z; } }
const field = (f, body) => Buffer.concat([num(f * 8 + 2), num(body.length), body]), int = (f, v) => Buffer.concat([num(f * 8), num(v)]), pair = (k, v) => field(13, Buffer.concat([field(1, Buffer.from(k)), field(2, Buffer.from(v))]));

function half(v) { const f = new Float32Array([v]), x = new Uint32Array(f.buffer)[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112, m = x & 0x7fffff; if (e <= 0) { if (e < -10) return s; const k = (m | 0x800000) >> 1 - e; return s | (k + 0x1000 >> 13); } if (e > 30) return s | 0x7bff; return Math.min(s | 0x7bff, (s | e << 10 | m >> 13) + (m & 0x1000 && (m & 0x2fff) ? 1 : 0)); }
/** n-bit rounding with one scale per row; the scale is the one with the least squared error, not simply the largest value */
function round(x, rows, bits) {
  const n = x.length / rows, top = 2 ** (bits - 1) - 1, q = new Int8Array(x.length), sc = new Float32Array(rows);
  for (let r = 0; r < rows; r++) { let m = 0; for (let i = r * n; i < r * n + n; i++) m = Math.max(m, Math.abs(x[i])); if (!m) { sc[r] = 0; continue; } let best = Infinity, bs = m / top; const tries = bits > 7 ? [1, 0.95, 0.9, 0.85, 0.8] : [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5]; for (const k of tries) { const s = m * k / top; let e = 0; for (let i = r * n; i < r * n + n; i++) { const v = Math.max(-top, Math.min(top, Math.round(x[i] / s))) * s - x[i]; e += v * v; } if (e < best) { best = e; bs = s; } } sc[r] = bs; for (let i = r * n; i < r * n + n; i++) q[i] = Math.max(-top, Math.min(top, Math.round(x[i] / bs))); }
  return { q, sc };
}

function pack(name, file, bits, opt = {}) {
  const b = fs.readFileSync(file), W = [], T = []; let off = 0; const model = [];
  for (const g of walk(b, 0, b.length)) {
    if (g.f !== 7) { model.push(b.subarray(g.at, g.to)); continue; }
    const graph = []; for (const e of walk(b, g.a, g.z)) {
      if (opt.cut && (e.f === 1 || e.f === 12)) { const s = b.toString('latin1', e.a, e.z); if (e.f === 1 && s.includes('Resize') && s.includes(opt.cut[0])) continue; if (e.f === 12) { graph.push(field(12, Buffer.concat([field(1, Buffer.from(opt.cut[1])), field(2, field(1, int(1, 1)))]))); continue; } } // the last step is left out, see brain-worker.js
      // a table written as a step of its own (Constant) becomes an ordinary table
      let own = null; if (e.f === 1) { let op = '', out = '', at = null; for (const q of walk(b, e.a, e.z)) { if (q.f === 4) op = b.toString('utf8', q.a, q.z); else if (q.f === 2) out = b.toString('utf8', q.a, q.z); else if (q.f === 5) for (const r of walk(b, q.a, q.z)) if (r.f === 5) at = r; } if (op === 'Constant' && at && at.z - at.a > 600) { own = out; e.a = at.a; e.z = at.z; } }
      if (e.f !== 5 && own === null) { graph.push(b.subarray(e.at, e.to)); continue; }
      const dims = []; let type = 0, raw = null; const keep = []; let nm = ''; for (const t of walk(b, e.a, e.z)) { if (t.f === 1) { if (t.w === 0) dims.push(t.v); else for (let p = t.a, v; p < t.z;) { [v, p] = varint(b, p); dims.push(v); } keep.push(b.subarray(t.at, t.to)); } else if (t.f === 2) { type = t.v; keep.push(b.subarray(t.at, t.to)); } else if (t.f === 8) { if (own === null) { nm = b.toString('utf8', t.a, t.z); keep.push(b.subarray(t.at, t.to)); } } else if (t.f === 9) raw = [t.a, t.z]; else keep.push(b.subarray(t.at, t.to)); }
      if (own !== null) { nm = own; keep.push(field(8, Buffer.from(own))); if (type !== 1 || !raw || raw[1] - raw[0] < 512) { graph.push(b.subarray(e.at, e.to)); continue; } }
      if (type !== 1 || !raw || raw[1] - raw[0] < 512) { graph.push(b.subarray(e.at, e.to)); continue; }
      const len = raw[1] - raw[0], x = new Float32Array(b.buffer.slice(b.byteOffset + raw[0], b.byteOffset + raw[1])), n = x.length;
      graph.push(field(5, Buffer.concat([...keep, pair('location', 'w'), pair('offset', String(off)), pair('length', String(len)), int(14, 1)])));
      const big = n >= 4096 && dims.length >= 2; let rows = dims[0]; const per = n / rows; if (opt.finer && per > 192) { let g = Math.ceil(per / 128); while (per % g) g++; rows = dims[0] * g; } if (!Number.isInteger(rows) || !Number.isInteger(n / rows)) rows = dims[0];
      const bitsHere = opt.fine && opt.fine.some(r => r.test(nm)) ? 8 : bits;
      if (big && bits < 16) { const { q, sc } = round(x, rows, bitsHere); T.push([off, n, 2, rows, bitsHere]); W.push(Buffer.from(sc.buffer), Buffer.from(q.buffer)); } else if (bits === 32) { T.push([off, n, 0]); W.push(Buffer.from(x.buffer)); } else { const h = new Uint16Array(n); for (let i = 0; i < n; i++) h[i] = half(x[i]); T.push([off, n, 1]); W.push(Buffer.from(h.buffer)); }
      off += len;
    }
    model.push(field(7, Buffer.concat(graph)));
  }
  const head = Buffer.concat(model), body = Buffer.concat([head, ...W]), z = bits === 32 ? body : zlib.deflateRawSync(body, { level: 9 });
  for (const old of fs.readdirSync(OUT + '/see').filter(f => f.startsWith(name + '-'))) fs.rmSync(`${OUT}/see/${old}`);
  const parts = []; for (let p = 0, i = 1; p < z.length; p += PART, i++) { const c = z.subarray(p, p + PART), h = crypto.createHash('sha256').update(c).digest('hex'), f = `see/${name}-${i}-${h.slice(0, 8)}.bin`; fs.writeFileSync(`${OUT}/${f}`, c); parts.push([f, c.length]); }
  console.log(name, bits + ' bits', 'tables', T.length, 'of numbers', (off / 4e6).toFixed(2) + ' M', 'raw', (body.length / 1e6).toFixed(2), '→', (z.length / 1e6).toFixed(2) + ' MB in', parts.length, 'parts, head', head.length);
  return { parts, head: head.length, room: off, full: body.length, flat: bits !== 32, tables: T };
}
// boxes: the finder of whole things (D-FINE, Objects365). Its tables for the names we cannot use stay in: they are small, and so the net stays the one that was tested
const NEW = {
  names: () => pack('names', M + 'pp-mobileseg-b/pp-mobileseg-base.onnx', +(arg('names') || 8), { finer: true, cut: ['save_infer_model/scale_0.tmp_0', 'conv2d_91.tmp_0'] }),
  deep: () => pack('deep', M + 'dav2-metric-indoor-s/model.onnx', +(arg('deep') || 8)),
  boxes: () => pack('boxes', M + `dfine-${arg('size') || 's'}-obj365/model.onnx`, +(arg('boxes') || 8), { finer: true })
};
// only=boxes: the other nets keep their files and names, so that a phone that has them does not load them again
const only = arg('only'), old = only ? await import('../site/js/brain-files.js') : null, N = {}; for (const k in NEW) N[k] = !only || only === k ? NEW[k]() : old.NETS[k];
let ort = old && old.ORT; if (!ort) { const wasm = fs.readFileSync(W15), small = zlib.deflateRawSync(wasm, { level: 9 }); ort = ['see/ort-1.31.1.bin', small.length, wasm.length]; fs.writeFileSync(OUT + '/see/ort-1.31.1.bin', small); console.log('engine', (wasm.length / 1e6).toFixed(2), '→', (small.length / 1e6).toFixed(2) + ' MB'); }
// the same engine with the way to the graphics chip in it (JSPI: Chrome since 137); the phone loads one of the two
let gpu = old && old.ORT_GPU; if (!gpu) { const wasm = fs.readFileSync(W15.replace('threaded.wasm', 'threaded.jspi.wasm')), small = zlib.deflateRawSync(wasm, { level: 9 }); gpu = ['see/ort-gpu-1.31.1.bin', small.length, wasm.length]; fs.writeFileSync(OUT + '/see/ort-gpu-1.31.1.bin', small); }
const show = n => `{ parts: ${JSON.stringify(n.parts)}, head: ${n.head}, room: ${n.room}, full: ${n.full}, flat: ${n.flat},\n    tables: ${JSON.stringify(n.tables)} }`;
fs.mkdirSync(OUT + '/js', { recursive: true });
fs.writeFileSync(OUT + '/js/brain-files.js', `/* Written by test/brain-pack.mjs; do not edit by hand. What the three nets consist of. */\nexport const ORT = ${JSON.stringify(ort)};\nexport const ORT_GPU = ${JSON.stringify(gpu)};\nexport const NETS = {\n${Object.keys(NEW).map(k => `  ${k}: ${show(N[k])}`).join(',\n')}\n};\n`);

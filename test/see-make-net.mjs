/* Makes the model files of "see" from the npm packages (needed only to build them again):
     node see-make-net.mjs <seg_f16.onnx of ptmaker-seg-rtmdet> <tfjs-backend-wasm-simd.wasm> <folder see/>
   Weights: one signed byte each, with one scale for each output channel. The plan (net.json) is a short list of steps for see-worker.js.
   Step: c conv [x, y, in, out, kernel, stride, groups, silu, place of the bytes, place of scales + bias] · a channel weights · + add · | join · m largest of k x k · u twice as large · b soft enlarge */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { read } from './see-onnx.mjs';
const [, , file, wasm, to] = process.argv, g = read(file), N = g.nodes, by = new Map(), users = new Map(); for (const n of N) { for (const o of n.out) by.set(o, n); for (const i of n.in) users.set(i, [...(users.get(i) || []), n]); }
const W = n => g.init[n] || g.init[(by.get(n) || { in: [''] }).in[0]] || (by.get(n) && by.get(n).op === 'Constant' ? by.get(n).at.value : null), val = n => Array.from(W(n).data);
const ids = new Map(), steps = [], B = [], F = []; let nb = 0, nf = 0; const id = k => { if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); };
const real = k => { const n = by.get(k); return n && n.op === 'Cast' ? real(n.in[0]) : k; };
/* the picture: channels, minus, divided by */
const sub = N.find(n => n.op === 'Sub'), div = N.find(n => n.op === 'Div'), pre = { mean: val(sub.in[1]), std: val(div.in[1]) }, gathers = N.filter(n => n.op === 'Gather').slice(0, 2).map(n => W(n.in[1]) ? val(n.in[1]) : n.in[1]); console.log('before the net', JSON.stringify(pre), JSON.stringify(gathers));
const start = users.get(div.out[0])[0]; let first = div.out[0], q = start; while (q.op !== 'Conv') { first = q.out[0]; q = users.get(first)[0]; } id(first);
function conv(n, y, silu) {
  const w = W(n.in[1]), b = W(n.in[2]), [co, ci, k] = w.dims, G = n.at.group, dw = G > 1; if (n.at.strides[0] !== n.at.strides[1] || n.at.pads[0] !== (k - 1) / 2) throw new Error('odd conv'); const q8 = new Int8Array(w.data.length), sc = new Float32Array(co), sz = ci * k * k; let e = 0, s2 = 0;
  for (let o = 0; o < co; o++) { let m = 1e-9; for (let i = 0; i < sz; i++) m = Math.max(m, Math.abs(w.data[o * sz + i])); sc[o] = m / 127; for (let c = 0; c < ci; c++) for (let a = 0; a < k * k; a++) { const v = w.data[(o * ci + c) * k * k + a], r = Math.round(v / sc[o]); /* to [k*k, in, out] */ q8[(a * ci + c) * co + o] = r; e += (v - r * sc[o]) ** 2; s2 += v * v; } }
  B.push(q8); F.push(sc, Float32Array.from(b.data)); const r = [id(real(n.in[0])), id(y), dw ? co : ci, co, k, n.at.strides[0], G, silu ? 1 : 0, nb, nf]; nb += q8.length; nf += 2 * co; return [r, Math.sqrt(e / s2)];
}
let worst = 0; const done = new Set();
for (const n of N.slice(N.indexOf(q))) {
  if (done.has(n)) continue; const u = users.get(n.out[0]) || [];
  if (n.op === 'Conv') { const s = u.find(z => z.op === 'Sigmoid'), m = s && u.find(z => z.op === 'Mul' && z.in.includes(s.out[0])); if (s && m) { done.add(s).add(m); const [r, e] = conv(n, m.out[0], true); worst = Math.max(worst, e); steps.push(['c', ...r]); } else { const [r, e] = conv(n, n.out[0], false); worst = Math.max(worst, e); steps.push(['c', ...r]); } }
  else if (n.op === 'ReduceMean') { const f = u[0], a = [users.get(f.out[0])[0]]; while (a[a.length - 1].op !== 'Clip') a.push(users.get(a[a.length - 1].out[0])[0]); const m = users.get(a[a.length - 1].out[0])[0]; if (Math.abs(val(a[0].in[1])[0] - 1 / 6) > 1e-6 || val(a[1].in[1])[0] !== 0.5) throw new Error('odd weights'); [f, ...a, m].forEach(z => done.add(z)); const [r] = conv(f, 'tmp' + steps.length, false); steps.push(['a', id(n.in[0]), id(m.out[0]), r[2], r[8], r[9]]); }
  else if (n.op === 'Add' && /blocks/.test(n.out[0])) steps.push(['+', id(n.in[0]), id(n.in[1]), id(n.out[0])]);
  else if (n.op === 'Concat' && n.at.axis === 1 && !/bbox_head\/Concat/.test(n.out[0])) steps.push(['|', n.in.map(id), id(n.out[0])]);
  else if (n.op === 'MaxPool') steps.push(['m', id(n.in[0]), id(n.out[0]), n.at.kernel_shape[0]]);
  else if (n.op === 'Resize') { const s = val(n.in[2])[2]; steps.push([n.at.mode === 'nearest' ? 'u' : 'b', id(n.in[0]), id(n.out[0]), s]); if (n.at.mode === 'nearest' && s !== 2) throw new Error('odd size'); }
}
const head = k => [0, 1, 2].map(i => ids.get(N.find(n => n.op === 'Conv' && n.out[0].includes(`/rtm_${k}.${i}/`)).out[0])), json = { from: 'RTMDet-Ins-tiny, OpenMMLab MMDetection, Apache-2.0 (npm ptmaker-seg-rtmdet 1.0.0), weights in 8 bits', mean: pre.mean, std: pre.std, cls: head('cls'), reg: head('reg'), ker: head('kernel'), feat: ids.get('feat'), bytes: nb, steps };
const bin = Buffer.concat([...B.map(b => Buffer.from(b.buffer)), Buffer.alloc((4 - nb % 4) % 4), ...F.map(f => Buffer.from(f.buffer, f.byteOffset, f.byteLength))]); json.floats = nb + (4 - nb % 4) % 4; fs.mkdirSync(to, { recursive: true });
fs.writeFileSync(path.join(to, 'net.json'), JSON.stringify(json)); fs.writeFileSync(path.join(to, 'net.bin'), bin); fs.copyFileSync(wasm, path.join(to, 'engine.wasm'));
console.log('steps', steps.length, 'bytes', bin.length, 'largest rounding error of a layer', worst.toFixed(4), 'heads', JSON.stringify([json.cls, json.reg, json.ker, json.feat]), 'sha', crypto.createHash('sha256').update(bin).digest('hex').slice(0, 12));

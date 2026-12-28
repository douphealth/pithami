// reads an ONNX file: nodes, attributes, weights. Only what is needed here
import fs from 'node:fs';
function msg(b) { // [field, wire, value] list
  const out = []; let o = 0; const vi = () => { let r = 0n, s = 0n; for (;;) { const c = b[o++]; r |= BigInt(c & 127) << s; if (c < 128) return r; s += 7n; } };
  while (o < b.length) { const t = Number(vi()), f = t >> 3, w = t & 7; if (w === 0) out.push([f, 0, BigInt.asIntN(64, vi())]); else if (w === 1) { out.push([f, 1, b.subarray(o, o + 8)]); o += 8; } else if (w === 2) { const n = Number(vi()); out.push([f, 2, b.subarray(o, o + n)]); o += n; } else if (w === 5) { out.push([f, 5, b.subarray(o, o + 4)]); o += 4; } else throw new Error('wire ' + w); }
  return out;
}
const S = b => Buffer.from(b).toString('utf8'), ints = (m, f) => { const r = []; for (const [k, w, v] of m) if (k === f) { if (w === 0) r.push(Number(v)); else { let o = 0; while (o < v.length) { let x = 0n, s = 0n; for (;;) { const c = v[o++]; x |= BigInt(c & 127) << s; if (c < 128) break; s += 7n; } r.push(Number(BigInt.asIntN(64, x))); } } } return r; };
const half = h => { const s = h >> 15 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15); };
export function tensor(b) {
  const m = msg(b), dims = ints(m, 1), type = Number((m.find(q => q[0] === 2) || [0, 0, 0n])[2]), name = S((m.find(q => q[0] === 8) || [0, 0, Buffer.alloc(0)])[2]), raw = (m.find(q => q[0] === 9) || [])[2]; let data;
  if (raw) { const a = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length); data = type === 1 ? new Float32Array(a) : type === 7 ? Array.from(new BigInt64Array(a), Number) : type === 6 ? new Int32Array(a) : type === 10 ? Float32Array.from(new Uint16Array(a), half) : type === 2 ? new Uint8Array(a) : type === 9 ? new Uint8Array(a) : null; }
  else if (type === 7) data = ints(m, 7); else if (type === 1) { data = []; for (const [k, w, v] of m) if (k === 4) for (let i = 0; i < v.length; i += 4) data.push(Buffer.from(v).readFloatLE(i)); } else data = ints(m, 5);
  return { name, dims, type, data };
}
export function read(file) {
  const g = msg(msg(fs.readFileSync(file)).find(q => q[0] === 7)[2]), info = b => { const m = msg(b), t = m.find(q => q[0] === 2); let shape = null; if (t) { const tt = msg(t[2]).find(q => q[0] === 1); if (tt) { const x = msg(tt[2]), sh = x.find(q => q[0] === 2); shape = [Number((x.find(q => q[0] === 1) || [0, 0, 0])[2]), sh ? msg(sh[2]).map(d => { const z = msg(d[2]); return z.length ? (z[0][0] === 1 ? Number(z[0][2]) : S(z[0][2])) : '?'; }) : null]; } } return { name: S(m.find(q => q[0] === 1)[2]), shape }; };
  const nodes = g.filter(q => q[0] === 1).map(q => { const m = msg(q[2]), at = {}; for (const [k, , v] of m) if (k === 5) { const a = msg(v), n = S(a.find(z => z[0] === 1)[2]), ty = Number((a.find(z => z[0] === 20) || [0, 0, 0])[2]); at[n] = ty === 1 ? Buffer.from(a.find(z => z[0] === 2)[2]).readFloatLE(0) : ty === 2 ? Number((a.find(z => z[0] === 3) || [0, 0, 0])[2]) : ty === 3 ? S(a.find(z => z[0] === 4)[2]) : ty === 7 ? ints(a, 8) : ty === 4 ? tensor(a.find(z => z[0] === 5)[2]) : '?' + ty; } return { op: S(m.find(z => z[0] === 4)[2]), name: S((m.find(z => z[0] === 3) || [0, 0, Buffer.alloc(0)])[2]), in: m.filter(z => z[0] === 1).map(z => S(z[2])), out: m.filter(z => z[0] === 2).map(z => S(z[2])), at }; });
  return { nodes, init: Object.fromEntries(g.filter(q => q[0] === 5).map(q => { const t = tensor(q[2]); return [t.name, t]; })), inputs: g.filter(q => q[0] === 11).map(q => info(q[2])), outputs: g.filter(q => q[0] === 12).map(q => info(q[2])) };
}
if (/onnx\.mjs$/.test(process.argv[1]) && process.argv[2]) {
  const m = read(process.argv[2]), c = {}; for (const n of m.nodes) c[n.op] = (c[n.op] || 0) + 1; console.log(JSON.stringify(c)); console.log('in', JSON.stringify(m.inputs), 'out', JSON.stringify(m.outputs)); let p = 0; for (const t of Object.values(m.init)) p += t.data.length; console.log('weights', p, Object.keys(m.init).length);
  if (process.argv[3] === 'all') for (const n of m.nodes) if (n.op !== 'Cast' || !/weight|bias/.test(n.out[0])) console.log(n.op, n.in.map(i => { const t = m.init[i] || m.init[i + '__h']; return i.replace(/^net\./, '').replace('backbone', 'bb') + (t ? '{' + t.dims + (t.data.length < 6 ? '=' + Array.from(t.data) : '') + '}' : ''); }).join(' , '), '->', n.out.join(','), JSON.stringify(n.at, (k, v) => (v && v.data ? { d: v.dims, v: Array.from(v.data).slice(0, 5) } : v)));
}

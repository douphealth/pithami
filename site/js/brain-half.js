/* The graphics chip works twice as fast with half-long numbers (16 bits). This rewrites a net's ONNX file in memory from 32 to 16 bits:
   its tables, its constants and its conversions. In and out stay 32 bits, so nobody outside notices. The kept files on the phone are the same for both ways. */
const TE = new TextEncoder(), TD = new TextDecoder();
const varint = (b, p) => { let v = 0, s = 1; for (; ;) { const c = b[p++]; v += (c & 127) * s; if (c < 128) return [v, p]; s *= 128; } };
function* walk(b) { let p = 0; while (p < b.length) { const at = p; let t, v = 0, a, z; [t, a] = varint(b, p); const w = t & 7; if (w === 0) [v, z] = varint(b, a); else if (w === 2) { let n; [n, a] = varint(b, a); z = a + n; } else z = a + (w === 1 ? 8 : 4); yield { f: t >>> 3, w, v, b: b.subarray(a, z), all: b.subarray(at, z) }; p = z; } }
const join = L => { let n = 0; for (const a of L) n += a.length; const o = new Uint8Array(n); n = 0; for (const a of L) { o.set(a, n); n += a.length; } return o; };
const num = v => { const o = []; while (v > 127) { o.push(v % 128 | 128); v = Math.floor(v / 128); } o.push(v); return Uint8Array.from(o); };
const field = (f, b) => join([num(f * 8 + 2), num(b.length), b]), int = (f, v) => join([num(f * 8), num(v)]), text = (f, s) => field(f, TE.encode(s)), str = e => TD.decode(e.b);
const floats = b => new Float32Array(b.slice().buffer), bytes = a => new Uint8Array(a.buffer);

/** the same numbers with 16 bits; what is too large becomes the largest there is, not endless */
const short = x => { const h = new Float16Array(x); for (let i = 0; i < h.length; i++) if (!isFinite(h[i]) && isFinite(x[i])) h[i] = x[i] < 0 ? -65504 : 65504; return bytes(h); };

/** one table: 32-bit numbers → 16-bit; those that lie outside (in "w") only get their new places, w itself is made in 16 bits by unpack() */
function table(b) {
  const L = []; let type = 0; for (const e of walk(b)) if (e.f === 2) type = e.v; if (type !== 1) return b;
  for (const e of walk(b)) {
    if (e.f === 2) L.push(int(2, 10)); else if (e.f === 9 || e.f === 4) L.push(field(9, short(floats(e.b))));
    else if (e.f === 13) { let k, v; for (const q of walk(e.b)) if (q.f === 1) k = str(q); else v = str(q); L.push(k === 'location' ? e.all : field(13, join([text(1, k), text(2, String(v / 2))]))); }
    else L.push(e.all);
  } return join(L);
}
/** the whole file */
export function half(model) {
  const out = [], G = []; let g; for (const e of walk(model)) if (e.f === 7) g = e.b; else out.push(e.all);
  // sizes for stretching (Resize) stay 32 bits long: the standard wants it so
  const long = new Set(), nodes = [], first = [], last = [], other = [], ends = new Map();
  for (const e of walk(g)) if (e.f === 1) { const n = { b: e.b, op: '', in: [], out: [], wide: false }; for (const q of walk(e.b)) if (q.f === 1) n.in.push(str(q)); else if (q.f === 2) n.out.push(str(q)); else if (q.f === 4) n.op = str(q); else if (q.f === 5) for (const r of walk(q.b)) if (r.f === 4 && str(r) === 'cubic') n.wide = true; if (n.op === 'Resize') for (const x of n.in.slice(1, 3)) if (x) long.add(x); nodes.push(n); } else if (e.f === 11 || e.f === 12) { let name = ''; for (const q of walk(e.b)) if (q.f === 1) name = str(q); ends.set(name, name + '_16'); (e.f === 11 ? first : last).push(name); other.push(e.all); } else if (e.f !== 13) other.push(e);
  const cast = (a, b, to) => field(1, join([text(1, a), text(2, b), text(4, 'Cast'), field(5, join([text(1, 'to'), int(3, to), int(20, 2)]))]));
  for (const n of first) G.push(cast(n, n + '_16', 10));
  for (const n of nodes) {
    if (n.wide) { // stretching in curves exists on the chip with 32 bits only
      const i = n.in[0], o = n.out[0]; G.push(cast(i, i + '_32', 1), field(1, join([...walk(n.b)].map(q => q.f === 1 && str(q) === i ? text(1, i + '_32') : q.f === 2 ? text(2, o + '_32') : q.all))), cast(o + '_32', o, 10)); continue; }
    const L = []; let free = n.op === 'Constant'; if (free) for (const q of walk(n.b)) if (q.f === 2 && long.has(str(q))) free = false;
    for (const q of walk(n.b)) {
      if ((q.f === 1 || q.f === 2) && ends.has(str(q))) L.push(text(q.f, ends.get(str(q))));
      else if (q.f === 5 && (free || n.op === 'ConstantOfShape')) L.push(field(5, join([...walk(q.b)].map(r => r.f === 5 ? field(5, table(r.b)) : r.all))));
      else if (q.f === 5 && n.op === 'Cast') L.push(field(5, join([...walk(q.b)].map(r => r.f === 3 && r.v === 1 ? int(3, 10) : r.all))));
      else L.push(q.all);
    } G.push(field(1, join(L)));
  }
  for (const n of last) G.push(cast(n + '_16', n, 1));
  for (const e of other) G.push(e instanceof Uint8Array ? e : e.f === 5 && ![...walk(e.b)].some(q => q.f === 8 && long.has(str(q))) ? field(5, table(e.b)) : e.all);
  out.push(field(7, join(G))); return join(out);
}

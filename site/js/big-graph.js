// The graph of the large distance net (Depth Anything 3 Metric Large: a plain DINOv2 ViT-L with a DPT head), written by ourselves, for any picture of gw × gh squares of 14 dots.
// The numbers stay outside, in "w"; T: name → [offset, bytes]. Works in the browser and in Node. Weights: Apache 2.0, https://huggingface.co/depth-anything/DA3METRIC-LARGE
const num = v => { const o = []; while (v > 127) { o.push(v % 128 | 128); v = Math.floor(v / 128); } o.push(v); return o; }, enc = new TextEncoder();
const cat = L => { let n = 0; for (const a of L) n += a.length; const o = new Uint8Array(n); n = 0; for (const a of L) { o.set(a, n); n += a.length; } return o; };
const len = (f, b) => cat([num(f * 8 + 2), num(b.length), b]), int = (f, v) => v < 0 ? cat([num(f * 8), neg(v)]) : cat([num(f * 8), num(v)]), txt = (f, s) => len(f, enc.encode(s)), neg = v => { let b = BigInt.asUintN(64, BigInt(v)); const o = []; while (b > 127n) { o.push(Number(b & 127n) | 128); b >>= 7n; } o.push(Number(b)); return o; }, f32 = (f, v) => cat([num(f * 8 + 5), new Uint8Array(new Float32Array([v]).buffer)]);
const attr = (k, v) => typeof v === 'string' ? len(5, cat([txt(1, k), txt(4, v), int(20, 3)])) : Array.isArray(v) ? len(5, cat([txt(1, k), ...v.map(x => int(8, x)), int(20, 7)])) : v instanceof Number ? len(5, cat([txt(1, k), f32(2, +v), int(20, 1)])) : len(5, cat([txt(1, k), int(3, v), int(20, 2)]));
const vinfo = (n, type, dims) => cat([txt(1, n), len(2, len(1, cat([int(1, type), len(2, cat(dims.map(d => len(1, int(1, d)))))])))]);
export const F = 256, HEADS = 16, C = 1024, TAPS = [4, 11, 17, 23];
/** the net runs in nine steps, one after the other: [first block, last block], and the head at the end. So no more than a tenth of it is in the memory at once */
export const STEPS = [[0, 1], [2, 4], [5, 8], [9, 11], [12, 14], [15, 17], [18, 20], [21, 23], null];
/** cubic (a = -0.75), the way PyTorch does it with a given scale: the table of places, 37 × 37, laid onto gw × gh */
export function places(P, gw, gh) {
  const M = 37, out = new Float32Array(gw * gh * C), W = (t, a = -0.75) => { t = Math.abs(t); return t <= 1 ? ((a + 2) * t - (a + 3)) * t * t + 1 : t < 2 ? (((t - 5) * t + 8) * t - 4) * a : 0; };
  const line = (n) => { const s = (n + 0.1) / M, L = []; for (let i = 0; i < n; i++) { const x = (i + 0.5) / s - 0.5, x0 = Math.floor(x), k = []; for (let j = -1; j < 3; j++) k.push([Math.max(0, Math.min(M - 1, x0 + j)), W(x - x0 - j)]); L.push(k); } return L; }, X = line(gw), Y = line(gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const o = (y * gw + x) * C; for (const [r, a] of Y[y]) for (const [q, b] of X[x]) { const w = a * b; if (!w) continue; const p = (r * M + q) * C; for (let c = 0; c < C; c++) out[o + c] += w * P[p + c]; } } return out;
}
/** the squares of 14 dots for a picture of this shape: about `most` of them */
export function squares(w, h, most) {
  let best = 9, G = [24, 32]; for (let a = 8; a < 60; a++) for (let c = 8; c < 60; c++) if (a * c <= most * 1.03 && a * c >= most * 0.94) { const e = Math.abs(Math.log(a / c / (w / h))) * 3 + Math.abs(Math.log(a * c / most)); if (e < best) { best = e; G = [a, c]; } } return G;
}
/** One step of the net as an ONNX file. o: { gw, gh, T, pos (cls and places as 32-bit numbers, first step only), block, last, up } ; ask(name, type, dims): only hears which tables the step needs.
    In: 'image' [1, 3, 14 gh, 14 gw] for the first step, 'x' [1, gw gh + 1, 1024] for the others, 't0' … 't3' (x after the blocks of TAPS) for the head. Out: 'y', at the end 'depth' [1, 1, last gh, last gw] */
export function graph(step, { gw, gh, T, pos, block = 32, last = 8, up = 4 }, ask) {
  const N = [], I = [], n = gw * gh, span = STEPS[step], add = (op, i, o, at = {}, dom) => { N.push(len(1, cat([...i.map(x => txt(1, x)), ...(Array.isArray(o) ? o : [o]).map(x => txt(2, x)), txt(4, op), ...Object.entries(at).map(([k, v]) => attr(k, v)), ...(dom ? [txt(7, dom)] : [])]))); return o; };
  const ext = (name, type, dims) => { if (ask) { ask(name, type, dims); return name; } const t = T[name]; if (!t) throw Error('no table ' + name); I.push(len(5, cat([...dims.map(d => int(1, d)), int(2, type), txt(8, name), len(13, cat([txt(1, 'location'), txt(2, 'w')])), len(13, cat([txt(1, 'offset'), txt(2, String(t[0]))])), len(13, cat([txt(1, 'length'), txt(2, String(t[1]))])), int(14, 1)]))); return name; };
  const own = (name, type, dims, bytes) => { I.push(len(5, cat([...dims.map(d => int(1, d)), int(2, type), txt(8, name), len(9, bytes)]))); return name; }, i64 = (name, v) => own(name, 7, [v.length], new Uint8Array(new BigInt64Array(v.map(BigInt)).buffer));
  const lin = (x, name, K, M, o) => { const nb = Math.ceil(K / block), q = add('MatMulNBits', [x, ext(name + '.q', 2, [M, nb, block / 2]), ext(name + '.s', 1, [M, nb])], o + '.m', { K, N: M, bits: 4, block_size: block, accuracy_level: 4 }, 'com.microsoft'); return add('Add', [q, ext(name + '.bias', 1, [M])], o); };
  const conv = (x, name, i, o, k, out, at = {}, bias = true, op = 'Conv') => add(op, [x, ext(name + '.weight', 1, op === 'Conv' ? [o, i, k, k] : [i, o, k, k]), ...(bias ? [ext(name + '.bias', 1, [o])] : [])], out, { kernel_shape: [k, k], pads: [0, 0, 0, 0], strides: [1, 1], dilations: [1, 1], group: 1, ...at });
  const norm = (x, name, o, e) => add('LayerNormalization', [x, ext(name + '.w', 1, [C]), ext(name + '.b', 1, [C])], o, { axis: -1, epsilon: new Number(e) });
  const done = (ins, out) => ask ? null : cat([int(1, 9), txt(2, 'pithami'), len(7, cat([...N, txt(2, 'big'), ...I, ...ins.map(([k, d]) => len(11, vinfo(k, 1, d))), len(12, vinfo(out[0], 1, out[1]))])), len(8, cat([txt(1, ''), int(2, 18)])), len(8, cat([txt(1, 'com.microsoft'), int(2, 1)]))]);
  if (span) {
    let x = 'x'; if (step === 0) { x = conv('image', 'patch', 3, C, 14, 'pe', { strides: [14, 14] }); x = add('Reshape', [x, i64('s.pe', [1, C, n])], 'pe.r'); x = add('Transpose', [x], 'pe.t', { perm: [0, 2, 1] }); x = add('Concat', [ext('cls', 1, [1, 1, C]), x], 'tok', { axis: 1 }); if (ask) ask('table', 1, [1 + 37 * 37, C]); else x = add('Add', [x, own('pos', 1, [1, n + 1, C], pos)], 'x0'); }
    for (let b = span[0]; b <= span[1]; b++) {
      const p = 'b' + b, z = b === span[1] ? 'y' : p + '.x2', h = norm(x, p + '.n1', p + '.h', 1e-6), qkv = lin(h, p + '.qkv', C, 3 * C, p + '.qkv.o'); add('Split', [qkv], [p + '.q', p + '.k', p + '.v'], { axis: -1, num_outputs: 3 });
      const a = add('MultiHeadAttention', [p + '.q', p + '.k', p + '.v'], p + '.att', { num_heads: HEADS }, 'com.microsoft'); x = add('Add', [x, add('Mul', [lin(a, p + '.proj', C, C, p + '.proj.o'), ext(p + '.ls1', 1, [C])], p + '.r1')], p + '.x1');
      const g = norm(x, p + '.n2', p + '.g', 1e-6), f = add('Gelu', [lin(g, p + '.fc1', C, 4 * C, p + '.fc1.o')], p + '.ge', {}, 'com.microsoft'); x = add('Add', [x, add('Mul', [lin(f, p + '.fc2', 4 * C, C, p + '.fc2.o'), ext(p + '.ls2', 1, [C])], p + '.r2')], z);
    }
    return done([step ? ['x', [1, n + 1, C]] : ['image', [1, 3, 14 * gh, 14 * gw]]], ['y', [1, n + 1, C]]);
  }
  i64('s.cut0', [1]); i64('s.cut1', [n + 1]); i64('s.ax', [1]); i64('s.map', [1, C, gh, gw]); ext('norm.w', 1, [C]); ext('norm.b', 1, [C]);
  const taps = [0, 1, 2, 3].map(i => { const t = 't' + i, y = add('LayerNormalization', [t, 'norm.w', 'norm.b'], t + '.n', { axis: -1, epsilon: new Number(1e-5) }); return add('Reshape', [add('Transpose', [add('Slice', [y, 's.cut0', 's.cut1', 's.ax'], t + '.c')], t + '.t', { perm: [0, 2, 1] }), 's.map'], t + '.m'); });
  const P1 = { pads: [1, 1, 1, 1] }, OUT = [256, 512, 1024, 1024], size = (x, c, h, w, o) => add('Resize', [x, '', '', i64(o + '.size', [1, c, h, w])], o, { mode: 'linear', coordinate_transformation_mode: 'align_corners', cubic_coeff_a: new Number(-0.75), nearest_mode: 'floor' });
  const L = taps.map((t, i) => { let y = conv(t, `head.projects.${i}`, C, OUT[i], 1, `p${i}`); if (i === 0) y = conv(y, 'head.resize_layers.0', 256, 256, 4, 'rs0', { strides: [4, 4] }, true, 'ConvTranspose'); if (i === 1) y = conv(y, 'head.resize_layers.1', 512, 512, 2, 'rs1', { strides: [2, 2] }, true, 'ConvTranspose'); if (i === 3) y = conv(y, 'head.resize_layers.3', 1024, 1024, 3, 'rs3', { strides: [2, 2], ...P1 }); return conv(y, `head.scratch.layer${i + 1}_rn`, OUT[i], F, 3, `rn${i + 1}`, P1, false); });
  const unit = (y, name, o) => add('Add', [conv(add('Relu', [conv(add('Relu', [y], o + '.a'), name + '.conv1', F, F, 3, o + '.b', P1)], o + '.c'), name + '.conv2', F, F, 3, o + '.d', P1), y], o), S = [[up * gh, up * gw], [4 * gh, 4 * gw], [2 * gh, 2 * gw], [gh, gw]]; let y = null;
  for (let r = 4; r >= 1; r--) { const nm = `head.scratch.refinenet${r}`; y = y ? add('Add', [y, unit(L[r - 1], nm + '.resConfUnit1', `r${r}.u1`)], `r${r}.s`) : L[3]; y = unit(y, nm + '.resConfUnit2', `r${r}.u2`); y = conv(r === 1 && up === 4 ? y : size(y, F, ...S[r - 1], `r${r}.z`), nm + '.out_conv', F, F, 1, `r${r}.o`); }
  y = conv(y, 'head.scratch.output_conv1', F, 128, 3, 'oc1', P1); if (last !== up) y = size(y, 128, last * gh, last * gw, 'oc1.z'); y = add('Relu', [conv(y, 'head.scratch.output_conv2.0', 128, 32, 3, 'oc2', P1)], 'oc2.r'); add('Exp', [conv(y, 'head.scratch.output_conv2.2', 32, 1, 1, 'oc3')], 'depth');
  return done(taps.map((_, i) => ['t' + i, [1, n + 1, C]]), ['depth', [1, 1, last * gh, last * gw]]);
}

import {validModel} from './model-integrity.js';
/* Finds furniture in a photo, on the device, in a worker of its own. Started by see.js only when there is a photo; nothing leaves the device.
   The net: RTMDet-Ins-tiny of OpenMMLab (Apache-2.0), 80 everyday things with their outlines, weights in 8 bits (see/net.bin, 6 MB; how it was made: test/see-make-net.mjs).
   The sums: the WebAssembly file of TensorFlow.js (Apache-2.0, see/engine.wasm, 0.4 MB) with XNNPACK, spoken to directly. No WebGL, no eval.
     answer('look', { data, w, h }) → [{ name, score, box: [x, y, w, h], low: [[x, y] ...] }]; data = dots of the picture (RGBA), low = the lower edge of the thing from left to right */
const HERE = new URL('../see/', import.meta.url), KEEP = 'see-pithami-1'; // the big files stay on the phone after the first time; the name must not begin with "pithami" (sw.js clears those)
/* the names of COCO that stand in a home, by their number; every other number counts as "something else" */
export const NAMES = { 13: 'bench', 56: 'chair', 57: 'couch', 58: 'plant', 59: 'bed', 60: 'table', 61: 'toilet', 62: 'tv', 63: 'laptop', 68: 'microwave', 69: 'oven', 71: 'sink', 72: 'fridge', 73: 'book', 75: 'vase' };

/* one file: from the phone when it was fetched before, else from the site */
async function file(name, consent) {
  const url = new URL(name,HERE).href;
  const valid = async r => r?.ok && await validModel('see/'+name,await r.clone().arrayBuffer());
  let cache;
  try {
    cache = await caches.open(KEEP);
    // Migrate old worker-relative keys only after verifying the bytes.
    const stored = await cache.match(url) || await cache.match(name);
    if (await valid(stored)) {
      if (!await cache.match(url)) await cache.put(url,stored.clone()).catch(()=>{});
      return stored;
    }
  } catch {}
  if (!consent) throw Error('net permission');
  const response = await fetch(url);
  if (!await valid(response)) throw Error('net integrity');
  if (cache) await cache.put(url,response.clone()).catch(()=>{});
  return response;
}

/* ---- the engine: memory, tensors, and the few kernels the net needs. A tensor is { id, p place in memory, h, w, c } ---- */
export async function engine(wasm) {
  let X, B = null, F = null; const grow = n => { try { X.memory.grow(Math.max(0, (n >>> 0) - X.memory.buffer.byteLength + 65535 >>> 16)); return 1; } catch { return 0; } }, see = () => { if (!B || B.buffer !== X.memory.buffer) { B = new Uint8Array(X.memory.buffer); F = new Float32Array(X.memory.buffer); } }, nil = c => () => c;
  const io = { env: { abort() { throw new Error('engine stopped'); }, emscripten_memcpy_big(d, s, n) { see(); B.copyWithin(d >>> 0, s >>> 0, (s >>> 0) + (n >>> 0)); }, emscripten_get_heap_max: nil(1610612736), emscripten_resize_heap: grow }, wasi_snapshot_preview1: { fd_close: nil(52), fd_seek: nil(70), fd_write(a, b, c, d) { see(); new Uint32Array(B.buffer)[d >>> 2] = 0; return 0; } } };
  X = (await WebAssembly.instantiate(wasm, io)).instance.exports; X.__wasm_call_ctors(); X.init_with_threads_count(1); let last = 0; const dim = X.malloc(64);
  const E = {
    X, get F() { see(); return F; }, alloc(n) { const p = X.malloc(n) >>> 0; if (!p) throw new Error('memory'); return p; },
    make(h, w, c, bytes) { const p = E.alloc(h * w * c * 4), id = ++last; X.register_tensor(id, h * w * c, p); if (bytes) { see(); F.set(bytes, p >>> 2); } return { id, p, h, w, c, n: h * w * c }; },
    free(t) { X.free(t.p); X.dispose_data(t.id); }, view: t => E.F.subarray(t.p >>> 2, (t.p >>> 2) + t.n),
    times(a, b) { see(); const d = new Int32Array(B.buffer, dim, 1); d[0] = a.n; X.Multiply(a.id, dim, 1, b.id, dim, 1, 0, a.id); },
    silu(t) { const s = E.make(t.h, t.w, t.c); X.Sigmoid(t.id, s.id); E.times(t, s); E.free(s); }
  }; return E;
}

/* ---- the net ---- */
export async function net(files = {}) {
  const [J, raw, wasm] = await Promise.all([files.json || file('net.json',files.consent === true).then(r => r.json()), files.bin || file('net.bin',files.consent === true).then(r => r.arrayBuffer()), files.wasm || file('engine.wasm',files.consent === true).then(r => r.arrayBuffer())]);
  const E = await engine(wasm), { X } = E, q = new Int8Array(raw, 0, J.bytes), fl = new Float32Array(raw, J.floats), L = new Map(), last = new Map(), keep = new Set([...J.cls, ...J.reg, ...J.ker, J.feat]);
  J.steps.forEach((s, i) => { for (const x of s[0] === '|' ? s[1] : s[0] === '+' ? [s[1], s[2]] : [s[1]]) last.set(x, i); });
  /* the weights of one layer, made ready the first time; the engine packs its own copy, so ours is given back after the first use */
  const layer = (at, n, co, f) => { let l = L.get(at); if (!l) { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = q[at + i] * fl[f + i % co]; l = { w: E.make(1, 1, n, w), b: E.make(1, 1, co, fl.subarray(f + co, f + 2 * co)) }; L.set(at, l); } return l; };
  function run(img, h, w) { // img = Float32Array h x w x 3, already in the net's own scale; h and w multiples of 32
    const T = new Map([[0, E.make(h, w, 3, img)]]);
    try {
      J.steps.forEach((s, i) => {
        const k = s[0]; if (k === 'c') { // convolution
          const [, xi, yi, ci, co, z, st, g, a, at, f] = s, x = T.get(xi), y = E.make(x.h / st, x.w / st, co), dw = g > 1, l = layer(at, dw ? z * z * co : z * z * ci * co, co, f), p = (z - 1) / 2;
          (dw ? X.FusedDepthwiseConv2D : X.FusedConv2D)(x.id, 1, x.h, x.w, l.w.id, z, z, l.b.id, p, p, p, p, 0, 1, 1, st, st, x.c, co, 0, 0, 0, y.id); if (l.w.p) { X.free(l.w.p); l.w.p = 0; } if (a) E.silu(y); T.set(yi, y);
        } else if (k === 'a') { // how much each channel counts
          const [, xi, yi, c, at, f] = s, x = T.get(xi), y = E.make(x.h, x.w, c), F = E.F, a = x.p >>> 2, b = y.p >>> 2, n = x.h * x.w, m = new Float64Array(c), v = new Float32Array(c); for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) m[j] += F[a + i * c + j]; for (let j = 0; j < c; j++) m[j] /= n;
          for (let o = 0; o < c; o++) { let t = 0; for (let j = 0; j < c; j++) t += q[at + j * c + o] * m[j]; t = t * fl[f + o] + fl[f + c + o]; v[o] = Math.min(1, Math.max(0, t / 6 + 0.5)); } for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) F[b + i * c + j] = F[a + i * c + j] * v[j]; T.set(yi, y);
        } else if (k === '+') { const x = T.get(s[1]), z = T.get(s[2]), y = E.make(x.h, x.w, x.c), F = E.F, a = x.p >>> 2, b = z.p >>> 2, o = y.p >>> 2; for (let i = 0; i < x.n; i++) F[o + i] = F[a + i] + F[b + i]; T.set(s[3], y); }
        else if (k === '|') { // side by side
          const xs = s[1].map(i => T.get(i)), c = xs.reduce((n, x) => n + x.c, 0), y = E.make(xs[0].h, xs[0].w, c), F = E.F, n = y.h * y.w; let o = 0; for (const x of xs) { const a = x.p >>> 2, b = (y.p >>> 2) + o, m = x.c; for (let i = 0; i < n; i++) for (let j = 0, u = a + i * m, v = b + i * c; j < m; j++) F[v + j] = F[u + j]; o += m; } T.set(s[2], y);
        } else if (k === 'm') { const x = T.get(s[1]), y = E.make(x.h, x.w, x.c), z = s[3], p = (z - 1) / 2; X.MaxPool(x.id, 1, x.h, x.w, z, z, p, p, p, p, 1, 1, 1, 1, x.c, x.c, y.id); T.set(s[2], y); }
        else if (k === 'u') { const x = T.get(s[1]), y = E.make(x.h * 2, x.w * 2, x.c), F = E.F, a = x.p >>> 2, o = y.p >>> 2, c = x.c; for (let r = 0; r < y.h; r++) for (let t = 0; t < y.w; t++) { const u = a + ((r >> 1) * x.w + (t >> 1)) * c, v = o + (r * y.w + t) * c; for (let j = 0; j < c; j++) F[v + j] = F[u + j]; } T.set(s[2], y); }
        else if (k === 'b') { const x = T.get(s[1]), y = E.make(x.h * s[3], x.w * s[3], x.c); X.ResizeBilinear(x.id, 1, x.h, x.w, x.c, y.h, y.w, 0, 1, y.id); T.set(s[2], y); }
        for (const [n, t] of T) if (!keep.has(n) && last.get(n) <= i) { E.free(t); T.delete(n); }
      }); const out = i => { const t = T.get(i); return { h: t.h, w: t.w, c: t.c, v: E.view(t).slice() }; }; return { cls: J.cls.map(out), reg: J.reg.map(out), ker: J.ker.map(out), feat: out(J.feat) };
    } finally { for (const t of T.values()) E.free(t); }
  }
  return { run, J, E, bytes: () => X.memory.buffer.byteLength };
}

/* ---- from the dots of a picture to things ---- */
const over = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return [0, 0]; const s = w * h, A = (a[2] - a[0]) * (a[3] - a[1]), Z = (b[2] - b[0]) * (b[3] - b[1]); return [s / (A + Z - s), s / Math.min(A, Z)]; };
/* a part of the picture, made S dots long, as the net wants it: colours turned round, middle taken off */
function feed(J, d, W, H, [x0, y0, x1, y1], S) {
  const bw = x1 - x0, bh = y1 - y0, k = Math.min(S / Math.max(bw, bh), 1.6), w = Math.max(32, Math.round(bw * k / 32) * 32), h = Math.max(32, Math.round(bh * k / 32) * 32), sx = bw / w, sy = bh / h, o = new Float32Array(w * h * 3), nx = Math.max(1, Math.round(sx)), ny = Math.max(1, Math.round(sy));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { // several looks for each dot, so that a large photo does not flicker
    let r = 0, g = 0, b = 0; for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) { const X = Math.min(W - 1.001, Math.max(0, x0 + (i + (u + 0.5) / nx) * sx - 0.5)), Y = Math.min(H - 1.001, Math.max(0, y0 + (j + (v + 0.5) / ny) * sy - 0.5)), ix = X | 0, iy = Y | 0, fx = X - ix, fy = Y - iy, p = (iy * W + ix) * 4, q = p + (iy + 1 < H ? W * 4 : 0), e = ix + 1 < W ? 4 : 0, a0 = (1 - fx) * (1 - fy), a1 = fx * (1 - fy), a2 = (1 - fx) * fy, a3 = fx * fy; r += d[p] * a0 + d[p + e] * a1 + d[q] * a2 + d[q + e] * a3; g += d[p + 1] * a0 + d[p + e + 1] * a1 + d[q + 1] * a2 + d[q + e + 1] * a3; b += d[p + 2] * a0 + d[p + e + 2] * a1 + d[q + 2] * a2 + d[q + e + 2] * a3; }
    const n = nx * ny, z = (j * w + i) * 3; o[z] = (b / n - J.mean[0]) / J.std[0]; o[z + 1] = (g / n - J.mean[1]) / J.std[1]; o[z + 2] = (r / n - J.mean[2]) / J.std[2];
  } return { img: o, w, h, sx, sy };
}
/* the outline of one thing: a small net of its own, on the common picture of outlines */
function outline(R, l, at, [bx0, by0, bx1, by1]) {
  const G = R.feat, K = R.ker[l], s = 8 << l, i = at % K.w, j = (at - i) / K.w, k = K.v.subarray(at * 169, at * 169 + 169), px = i * s, py = j * s, x0 = Math.max(0, Math.floor(bx0 / 8) - 1), x1 = Math.min(G.w - 1, Math.ceil(bx1 / 8) + 1), y0 = Math.max(0, Math.floor(by0 / 8) - 1), y1 = Math.min(G.h - 1, Math.ceil(by1 / 8) + 1), w = x1 - x0 + 1, h = y1 - y0 + 1, m = new Float32Array(w * h), a = new Float32Array(10), b = new Float32Array(8);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { a[0] = (px - (x0 + x) * 8) / (s * 8); a[1] = (py - (y0 + y) * 8) / (s * 8); const p = ((y0 + y) * G.w + x0 + x) * 8; for (let c = 0; c < 8; c++) a[2 + c] = G.v[p + c]; for (let o = 0; o < 8; o++) { let t = k[152 + o]; for (let c = 0; c < 10; c++) t += k[o * 10 + c] * a[c]; b[o] = t > 0 ? t : 0; } let z = k[168]; for (let o = 0; o < 8; o++) { let t = k[160 + o]; for (let c = 0; c < 8; c++) t += k[80 + o * 8 + c] * b[c]; if (t > 0) z += k[144 + o] * t; } m[y * w + x] = z; }
  return { m, w, h, x0, y0 };
}
/* the lower edge of the thing, column by column, between the dots of the outline picture */
function lower(o, [bx0, by0, bx1, by1]) { const n = 25, out = []; for (let c = 0; c < n; c++) { const X = bx0 + (bx1 - bx0) * (c + 0.5) / n, u = Math.min(o.w - 1.001, Math.max(0, X / 8 - o.x0)), i = u | 0, f = u - i, at = y => o.m[y * o.w + i] * (1 - f) + o.m[y * o.w + Math.min(o.w - 1, i + 1)] * f; for (let y = o.h - 1; y >= 0; y--) { const v = at(y); if (v > 0) { const z = y + 1 < o.h ? at(y + 1) : v, e = z < 0 ? v / (v - z) : 0; out.push([X, Math.min(by1, (o.y0 + y + e) * 8)]); break; } } } return out; }

/* one look at one part of the picture */
export function look(N, P, part, S, least) {
  const { J } = N, f = feed(J, P.data, P.w, P.h, part, S), R = N.run(f.img, f.h, f.w), out = [], cut = Math.log(least / (1 - least));
  R.cls.forEach((C, l) => { const s = 8 << l, G = R.reg[l]; for (let a = 0; a < C.h * C.w; a++) { let b = -99, n = -1; for (let c = 0; c < 80; c++) { const v = C.v[a * 80 + c]; if (v > b) { b = v; n = c; } } if (b < cut) continue; const x = a % C.w * s, y = ((a / C.w) | 0) * s, d = [0, 1, 2, 3].map(i => Math.max(0, G.v[a * 4 + i]) * s); out.push({ l, a, n, score: 1 / (1 + Math.exp(-b)), b: [Math.max(0, x - d[0]), Math.max(0, y - d[1]), Math.min(f.w, x + d[2]), Math.min(f.h, y + d[3])] }); } });
  out.sort((a, b) => b.score - a.score); const kept = []; for (const o of out) { if (o.b[2] - o.b[0] < 4 || o.b[3] - o.b[1] < 4 || kept.some(k => { const [u, i] = over(k.b, o.b); return u > 0.6 || k.n === o.n && (u > 0.5 || i > 0.88); })) continue; kept.push(o); if (kept.length > 60) break; }
  return kept.filter(o => NAMES[o.n]).map(o => { const back = (x, y) => [part[0] + x * f.sx, part[1] + y * f.sy], [x0, y0] = back(o.b[0], o.b[1]), [x1, y1] = back(o.b[2], o.b[3]); return { name: NAMES[o.n], score: o.score, box: [x0, y0, x1 - x0, y1 - y0], low: lower(outline(R, o.l, o.a, o.b), o.b).map(p => back(...p)) }; });
}
/* the whole picture, then (tiles: true) overlapping parts of it, larger */
export function all(N, P, o = {}) {
  const S = o.size || 640, least = o.least || 0.3, A = look(N, P, [0, 0, P.w, P.h], S, least).map(q => ({ ...q, from: 0 })); if (!o.tiles || Math.max(P.w, P.h) < S * 1.3) return A;
  const L = Math.max(P.w, P.h), T = Math.min(Math.min(P.w, P.h), L * 0.62), nx = P.w > T * 1.05 ? 2 : 1, ny = P.h > T * 1.05 ? 2 : 1, B = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = nx > 1 ? i * (P.w - T) : 0, y = ny > 1 ? j * (P.h - T) : 0, part = [x, y, Math.min(P.w, x + T), Math.min(P.h, y + T)], e = T * 0.015; for (const q of look(N, P, part, S, least)) { const [a, b, w, h] = q.box; /* what the edge of the part cuts off is not whole */ if (a < part[0] + e && part[0] > 1 || b < part[1] + e && part[1] > 1 || a + w > part[2] - e && part[2] < P.w - 1 || b + h > part[3] - e && part[3] < P.h - 1) continue; B.push({ ...q, from: 1 }); } }
  const out = [], box = q => [q.box[0], q.box[1], q.box[0] + q.box[2], q.box[1] + q.box[3]]; for (const q of [...A, ...B].sort((a, b) => b.score - a.score)) if (!out.some(k => { const [u, i] = over(box(k), box(q)); return u > 0.55 || k.name === q.name && i > 0.8; })) out.push(q); return out;
}

/* ---- talking to the page ---- */
let N = null, waits = null; const ready = consent => N ? Promise.resolve(N) : (waits = waits || net({consent}).then(n => (N = n), e => { waits = null; throw e; }));
export async function answer(name, a) { if (name === 'warm') { await ready(a?.consent); return true; } if (name === 'look') { const n = await ready(a?.consent), t = performance.now(), r = all(n, { data: a.data, w: a.w, h: a.h }, a); return { found: r, ms: Math.round(performance.now() - t), memory: n.bytes() }; } throw new Error(name); }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = async e => { const { id, name, args } = e.data; try { self.postMessage({ id, out: await answer(name, args) }); } catch (x) { self.postMessage({ id, error: String(x && x.message || x) }); } }; self.postMessage({ up: true }); }

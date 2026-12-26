/* The two nets, one after the other, away from the page. Nothing leaves the device.
   names: every dot of the picture gets a name (PP-MobileSeg, 150 names of ADE20K); deep: every dot gets a distance (Depth Anything V2, small, indoors).
   The files are fetched once and kept in a store of our own (brain-pithami-1), part by part, so that a broken download goes on where it stopped. */
import { intact } from './model-integrity.js';
import * as ort from './vendor/ort/ort.js';
import { ORT, NETS } from './brain-files.js';
import { unpack, inflate, gone } from './brain-unpack.js';
const KEEP = 'brain-pithami-1', SITE = new URL('../', import.meta.url), S = {}; let stop = null;
const MEAN = [0.485, 0.456, 0.406], DEV = [0.229, 0.224, 0.225];

const kept = async () => { try { return await caches.open(KEEP); } catch { return null; } };           // no store: private window
/** one file, from the store or the net; told(n) after every piece */
async function file([path, size], c, tell) {
  const name = new URL(path, SITE).href;
  if (c) try { const r = await c.match(name); if (r) { const b = new Uint8Array(await r.arrayBuffer()); if (b.length === size && await intact(path,b)) { tell(size); return b; } await c.delete(name); } } catch { /* unreadable: fetch again */ }
  const r = await fetch(name, { signal: stop.signal, cache:'no-store' }); if (!r.ok) throw new Error('net ' + r.status);
  const out = new Uint8Array(size); let n = 0;
  if (r.body && r.body.getReader) { const g = r.body.getReader(); for (; ;) { const { done, value } = await g.read(); if (done) break; if (n + value.length > size) throw new Error('net size'); out.set(value, n); n += value.length; tell(value.length); } } else { const b = new Uint8Array(await r.arrayBuffer()); n = b.length; if (n === size) out.set(b); tell(n); }
  if (n !== size || !await intact(path,out)) throw new Error('net integrity');
  if (c) try { await c.put(name, new Response(out, { headers: { 'content-type': 'application/octet-stream' } })); } catch { /* full: goes on without */ }
  return out;
}
const threads = () => { if (!self.crossOriginIsolated || typeof SharedArrayBuffer !== 'function') return 1; const n = navigator.hardwareConcurrency || 2; return Math.max(1, Math.min(navigator.deviceMemory < 3 ? 2 : 4, n > 4 ? 4 : n - 1)); };
async function session(k, c, tell) {
  if (S[k]) return; const N = NETS[k], parts = []; for (const p of N.parts) parts.push(await file(p, c, tell));
  const m = await unpack(N, parts); gone(...parts);
  S[k] = await ort.InferenceSession.create(m.head, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, enableCpuMemArena: false, extra: { session: { disable_prepacking: '1' } }, /* 50 MB less, and measured not slower */ externalData: [{ path: 'w', data: m.w }] }); gone(m.w, m.head); // the engine has its own copy now
}
const OP = {
  async start({ only, threads: want }) {
    stop = new AbortController(); const need = ['names', 'deep'].filter(k => (!only || only === k)), c = await kept(), all = [ORT, ...need.flatMap(k => NETS[k].parts)], sum = all.reduce((s, f) => s + f[1], 0); let got = 0, last = 0;
    const tell = n => { got += n; const v = got / sum; if (v - last > 0.004 || v === 1) { last = v; postMessage({ progress: v }); } };
    if (c) try { const now = new Set(all.map(f => f[0]).concat(Object.values(NETS).flatMap(n => n.parts.map(f => f[0])))); for (const r of await c.keys()) if (![...now].some(n => r.url.endsWith('/' + n))) await c.delete(r); } catch { /* */ }
    if (!OP.on) { const b = await inflate([await file(ORT, c, tell)], ORT[2]); ort.env.logLevel = 'error'; ort.env.wasm.wasmBinary = b.buffer; ort.env.wasm.wasmPaths = { mjs: new URL('./vendor/ort/ort-threads.js', import.meta.url).href }; ort.env.wasm.numThreads = want || threads(); ort.env.wasm.proxy = false; OP.on = true; } else tell(ORT[1]);
    for (const k of need) { if (S[k]) { for (const p of NETS[k].parts) tell(p[1]); continue; } await session(k, c, tell); }
    return { threads: ort.env.wasm.numThreads };
  },
  /** names: Uint8 rgba of 512×512 → a name for every dot */
  async names({ rgba, w, h }) {
    const t = performance.now(), n = w * h, x = plane(rgba, n), r = await S.names.run({ [S.names.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w]) }), out = r[S.names.outputNames[0]], lab = spread(out.data, out.dims[1], out.dims[3], out.dims[2], w, h); out.dispose(); return { lab, ms: performance.now() - t, give: [lab.buffer] };
  },
  /** deep: rgba of w×h (multiples of 14) → what the net says, still without the lens */
  async deep({ rgba, w, h }) {
    const t = performance.now(), n = w * h, r = await S.deep.run({ [S.deep.inputNames[0]]: new ort.Tensor('float32', plane(rgba, n), [1, 3, h, w]) }), out = r[S.deep.outputNames[0]], dep = out.data.slice(); out.dispose(); return { dep, ms: performance.now() - t, give: [dep.buffer] };
  },
};
/** The net answers for every 8th dot. Between them its numbers run straight (the net's own last step, which would need 157 MB); the largest one names the dot.
    In a cell only names can win whose largest corner beats the best smallest corner: that leaves two or three of 150, and the result is exactly the same. */
export function spread(v, C, gw, gh, w, h) {
  const lab = new Uint8Array(w * h), g = gw * gh, sx = gw / w, sy = gh / h, X = new Float32Array(w), Xi = new Int16Array(w), cand = new Int32Array(C); for (let x = 0; x < w; x++) { const f = Math.max(0, (x + 0.5) * sx - 0.5); Xi[x] = Math.min(gw - 1, Math.floor(f)); X[x] = f - Xi[x]; }
  for (let y = 0; y < h;) { const f0 = Math.max(0, (y + 0.5) * sy - 0.5), r = Math.min(gh - 1, Math.floor(f0)), r1 = Math.min(gh - 1, r + 1); let ye = y; while (ye < h && Math.min(gh - 1, Math.floor(Math.max(0, (ye + 0.5) * sy - 0.5))) === r) ye++;
    for (let x = 0; x < w;) { const c0 = Xi[x], c1 = Math.min(gw - 1, c0 + 1); let xe = x; while (xe < w && Xi[xe] === c0) xe++; const a = r * gw + c0, b = r * gw + c1, c = r1 * gw + c0, d = r1 * gw + c1; let low = -Infinity, n = 0;
      for (let k = 0, o = 0; k < C; k++, o += g) { const m = Math.min(v[o + a], v[o + b], v[o + c], v[o + d]); if (m > low) low = m; } for (let k = 0, o = 0; k < C; k++, o += g) if (Math.max(v[o + a], v[o + b], v[o + c], v[o + d]) >= low) cand[n++] = k;
      if (n === 1) { for (let j = y; j < ye; j++) lab.fill(cand[0], j * w + x, j * w + xe); } else for (let j = y; j < ye; j++) { const fy = Math.max(0, (j + 0.5) * sy - 0.5) - r; for (let i = x; i < xe; i++) { const fx = X[i]; let best = -Infinity, w1 = 0; for (let q = 0; q < n; q++) { const o = cand[q] * g, t = v[o + a] + (v[o + b] - v[o + a]) * fx, u = v[o + c] + (v[o + d] - v[o + c]) * fx, z = t + (u - t) * fy; if (z > best) { best = z; w1 = cand[q]; } } lab[j * w + i] = w1; } }
      x = xe; } y = ye; }
  return lab;
}
function plane(b, n) { const x = new Float32Array(3 * n); for (let c = 0; c < 3; c++) { const m = MEAN[c] * 255, d = 1 / (DEV[c] * 255); for (let i = 0, o = c * n, p = c; i < n; i++, p += 4) x[o + i] = (b[p] - m) * d; } return x; }

let line = Promise.resolve(); // one thing at a time, in the order asked for
onmessage = e => { const { id, op, args } = e.data; if (op === 'halt') { stop?.abort(); return; } line = line.then(async () => { try { const { give, ...out } = await OP[op](args || {}); postMessage({ id, out }, give || []); } catch (x) { postMessage({ id, error: String(x && x.message || x), name: x && x.name }); } }); };
postMessage({ ready: 1 });

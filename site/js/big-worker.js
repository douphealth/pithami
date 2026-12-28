/* The large distance net (Depth Anything 3 Metric Large, Apache 2.0), away from the page. Nothing leaves the device.
   It is ten times as large as what a phone likes to hold, so it is never whole in the memory: nine steps, each is read from the store of the phone, used and thrown away again.
   The parts are fetched once (187 MB) and kept in a store of their own (big-pithami-1); a broken download goes on where it stopped. */
import { ORT } from './brain-files.js';
import { PARTS, TABLES, BYTES } from './big-files.js';
import { validModel } from './model-integrity.js';
import { inflate, gone } from './brain-unpack.js';
import { graph, places, STEPS, C } from './big-graph.js';
const KEEP = 'big-pithami-1', FIRST = 'brain-pithami-1', SITE = new URL('../', import.meta.url), at = f => new URL(f, SITE).href, MEAN = [0.485, 0.456, 0.406], DEV = [0.229, 0.224, 0.225];
let ort = null, stop = new AbortController(), given = false; const here = () => { if (stop.signal.aborted) throw new DOMException('stopped', 'AbortError'); }, tell = (what, v) => postMessage({ progress: v, what });
const open = async n => { try { return await caches.open(n); } catch { return null; } };

/** one file, out of the store or from the net; heard(n) after every piece. need: false → only see to it that it is in the store */
async function file(f, size, c, heard, need = true) {
  const name = at(f); if (c) { const r = await c.match(name); if (r) { if (!need) { heard(size); return null; } const b = new Uint8Array(await r.arrayBuffer()); if (b.length === size && await validModel(f, b)) { heard(size); return b; } await c.delete(name); } }
  if (!given) throw new Error('net permission'); const r = await fetch(name, { signal: stop.signal }); if (!r.ok) throw new Error('net ' + r.status); const b = new Uint8Array(size); let n = 0; const g = r.body.getReader();
  for (; ;) { const { done, value } = await g.read(); if (done) break; if (n + value.length > size) throw new Error('net size'); b.set(value, n); n += value.length; heard(value.length); } if (n !== size || !await validModel(f, b)) throw new Error('net integrity');
  if (c) try { await c.put(name, new Response(b, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { if (!need) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); void e; } return b;
}
const threads = () => { if (!self.crossOriginIsolated || typeof SharedArrayBuffer !== 'function') return 1; const n = navigator.hardwareConcurrency || 2; return Math.max(1, Math.min(4, n > 4 ? 4 : n - 1)); };
async function engine(want) { if (ort) return; const b = await inflate([await file(ORT[0], ORT[1], await open(FIRST), () => { })], ORT[2]); ort = await import('./vendor/ort/ort.js'); ort.env.logLevel = 'error'; ort.env.wasm.wasmBinary = b.buffer; ort.env.wasm.wasmPaths = { mjs: new URL('./vendor/ort/ort-threads.js', import.meta.url).href }; ort.env.wasm.numThreads = want || threads(); ort.env.wasm.proxy = false; }

/** the tables of one step, each where the graph looks for it → { w, T, table } */
async function tables(s, c) {
  const L = TABLES[s], T = {}; let size = 0, table = null; for (const q of L) if (q && q[0] !== 'table') { size = Math.ceil(size / 64) * 64; const n = q[1] ? q[2] * 4 : q[2]; T[q[0]] = [size, n]; size += n; } const w = new Uint8Array(size), P = PARTS.filter(p => p[3] === s); let k = 0;
  const next = async () => { const [f, z, full] = P[k++], b = await file(f, z, c, () => { }), o = await inflate([b], full); gone(b); here(); return o; }; let b = await next(), p = 0;
  for (const q of L) {
    if (!q) { gone(b); b = await next(); p = 0; continue; } const [n, kind, count, rows] = q; if (kind === 0) { w.set(b.subarray(p, p + count), T[n][0]); p += count; continue; } const o = n === 'table' ? table = new Float32Array(count) : new Float32Array(w.buffer, T[n][0], count);
    if (kind === 1) { const h = new Uint16Array(b.slice(p, p + 2 * count).buffer); for (let i = 0; i < count; i++) { const v = h[i], e = v >> 10 & 31, m = v & 1023; o[i] = (v & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); } p += 2 * count; }
    else { const m = new Float32Array(b.slice(p, p + rows * 4).buffer), v = new Int8Array(b.buffer, p + rows * 4, count), e = count / rows; for (let r = 0, i = 0; r < rows; r++) for (const f = m[r], z = i + e; i < z; i++) o[i] = v[i] * f; p += rows * 4 + count; }
  } gone(b); return { w, T, table };
}
function plane(b, n) { const x = new Float32Array(3 * n); for (let c = 0; c < 3; c++) { const m = MEAN[c] * 255, d = 1 / (DEV[c] * 255); for (let i = 0, o = c * n, p = c; i < n; i++, p += 4) x[o + i] = (b[p] - m) * d; } return x; }

const OP = {
  /** everything into the store of the phone */
  async fetch({ consent }) {
    given = consent === true; const c = await open(KEEP); if (!c) throw new Error('store'); const now = new Set(PARTS.map(p => at(p[0]))); for (const r of await c.keys()) if (!now.has(r.url)) await c.delete(r);
    let got = 0, last = 0; const heard = n => { got += n; const v = Math.min(1, got / BYTES); if (v - last > 0.003 || v === 1) { last = v; tell('load', v); } }; for (const [f, z] of PARTS) { here(); await file(f, z, c, heard, false); } return {};
  },
  /** pics: [{ rgba, gw, gh }], pictures of 14 gw × 14 gh dots, all of the same shape → what the net says: metres = that × focal length in dots ÷ 300 */
  async run({ pics, last = 8, up = 4, want }) {
    const t0 = performance.now(), [{ gw, gh }] = pics, n = gw * gh, c = await open(KEEP), X = [], TAP = pics.map(() => []), out = [], ms = []; await engine(want); here();
    for (let s = 0; s < STEPS.length; s++) {
      const t1 = performance.now(), { w, T, table } = await tables(s, c); let pos; if (table) { const q = places(table.subarray(C), gw, gh), a = new Float32Array(C + q.length); a.set(table.subarray(0, C)); a.set(q, C); pos = new Uint8Array(a.buffer); }
      const g = graph(s, { gw, gh, T, pos, last, up }), S = await ort.InferenceSession.create(g, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, enableCpuMemArena: false, externalData: [{ path: 'w', data: w }] }); gone(w); const t2 = performance.now();
      try { for (let i = 0; i < pics.length; i++) { here(); let feed; if (s === 0) feed = { image: new ort.Tensor('float32', plane(pics[i].rgba, n * 196), [1, 3, 14 * gh, 14 * gw]) }; else if (STEPS[s]) feed = { x: new ort.Tensor('float32', X[i], [1, n + 1, C]) }; else feed = Object.fromEntries(TAP[i].map((v, j) => ['t' + j, new ort.Tensor('float32', v, [1, n + 1, C])]));
        const r = await S.run(feed), y = r[S.outputNames[0]]; if (STEPS[s]) { X[i] = y.data.slice(); if ([1, 3, 5, 7].includes(s)) TAP[i].push(X[i]); } else out.push({ dep: y.data.slice(), w: last * gw, h: last * gh }); y.dispose(); tell('work', (s + (i + 1) / pics.length) / STEPS.length); await new Promise(q => setTimeout(q)); } } finally { await S.release(); }
      ms.push([Math.round(t2 - t1), Math.round(performance.now() - t2)]);
    } return { out, ms: performance.now() - t0, steps: ms, threads: ort.env.wasm.numThreads, give: out.map(o => o.dep.buffer) };
  },
};
onmessage = async e => { const { id, op, args } = e.data; if (op === 'halt') { stop.abort(); return; } stop = new AbortController(); try { const { give, ...out } = await OP[op](args || {}); postMessage({ id, out }, give || []); } catch (x) { postMessage({ id, error: String(x && x.message || x), name: x && x.name }); } };
postMessage({ ready: 1 });

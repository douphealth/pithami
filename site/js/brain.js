/* What is in a picture of a room, and how far away: the page's side of brain-worker.js. The picture never leaves the device.
     brain.able()            → can this device do it (WebAssembly with SIMD, unpacking, module workers)
     await brain.size(only)  → MB that still have to be loaded; 0 when everything is kept
     await brain.start({ progress(0…1), signal, only })  → loads (first time only) and warms up. only: 'names' | 'deep' for one net
     await brain.look(img, { f, depth, fine, signal })  → { lab, dep, dw, dh, ms }
         img    ImageBitmap | ImageData | canvas | video | image, any shape; taken down at once, may be closed right after the call
         f      focal length ÷ width of the picture (without it: a usual main camera)
         fine   true: the distances from a larger picture, a little better, twice the time (for a single photo)
         lab    Uint8Array(512 × 512), a name 0…149 (ADE20K) for every dot of the picture squeezed to a square
         dep    Float32Array(dw × dh), metres straight ahead (not along the ray), the lens taken into account; null with depth: false
     brain.stop()            → ends everything and gives the memory back. look() afterwards starts again by itself, from what is kept
   Without work for a minute and a half the worker is closed by itself, so that a phone gets its memory back.
   Errors have a .why: 'old' (this device cannot), 'net' (not loaded), 'stop' (stopped by us), 'broken' (failed twice), 'slow', 'empty'. */
import { ORT, NETS } from './brain-files.js';
const KEEP = 'brain-pithami-1', LONG = 90000, REST = 90000, SIDE = 512;
/* metres = what the net says × K × (focal length ÷ √dots, both in the net's own picture) ^ LENS × (width ÷ height) ^ BENT, for each size its own K.
   Fitted to 24 real rooms with known distances (test/brain-depth.mjs) and 5 rooms whose size is known from their doors (test/brain-lens.mjs), every room counting the same.
   A single picture is still off by about 8 % in the middle, one in ten by more than 20 %: whoever knows a true size in the picture (a door, the height of the camera) should scale by that. */
export const SMALL = { dots: 280 * 210, K: 0.671 }, FINE = { dots: 364 * 280, K: 0.725 }, LENS = 0.9, BENT = 0.2;
const fail = (why, text) => Object.assign(new Error(text || why), { why });

let can; const able = () => { if (can === undefined) try { can = typeof Worker === 'function' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); if (can) new DecompressionStream('deflate-raw'); /* a browser with these (2023 and later) has module workers too */ } catch { can = false; } return can; };

let W = null, id = 0, ready = null, hear = null, only, rest = 0, calm = false; const open = new Map();
function close(e) { clearTimeout(rest); if (W) W.terminate(); W = null; ready = null; for (const q of [...open.values()]) q.no(e || fail('stop')); open.clear(); }
function ask(op, args, give, long = LONG) {
  clearTimeout(rest);
  if (!W) { const w = W = new Worker(new URL('./brain-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => { const m = e.data; if (W !== w) return; if (m.ready) { w.up = true; return; } if ('progress' in m) { hear?.(m.progress); return; } const q = open.get(m.id); if (!q) return; open.delete(m.id); if (m.error) q.no(fail(/^net|fetch|network|load failed/i.test(m.error) ? 'net' : m.name === 'AbortError' ? 'stop' : 'lost', m.error)); else q.yes(m.out); if (!open.size) { clearTimeout(rest); rest = setTimeout(close, REST); } };
    w.onerror = e => { e.preventDefault?.(); if (W === w) close(fail(w.up || e.message ? 'lost' : 'net', e.message || 'worker')); }; /* never came up and says nothing: its file could not be fetched */ w.onmessageerror = w.onerror; }
  return new Promise((yes, no) => { const n = ++id, t = long ? setTimeout(() => close(fail('slow')), long) : 0, end = f => v => { clearTimeout(t); f(v); }; open.set(n, { yes: end(yes), no: end(no) }); W.postMessage({ id: n, op, args }, give || []); });
}
const parts = k => [ORT, ...Object.keys(NETS).filter(n => !k || k === n).flatMap(n => NETS[n].parts)];
async function size(k) { let n = 0; try { const c = await caches.open(KEEP); for (const [f, s] of parts(k)) if (!await c.match(new URL('../' + f, import.meta.url).href)) n += s; } catch { n = parts(k).reduce((s, f) => s + f[1], 0); } return n / 1e6; }

async function start(o = {}) {
  if (!able()) throw fail('old'); if (o.signal?.aborted) throw fail('stop');
  if (ready && only && only !== o.only) { await ready.catch(() => { }); ready = null; }                  // one net is there, now the other too
  if (o.progress) hear = o.progress;
  if (!ready) { only = o.only; const p = ready = (async () => {
    const r = await ask('start', { only, threads: o.threads || (calm ? 1 : 0) }, null, 120000);           // a stalled connection must offer the manual path
    if (only !== 'deep') await ask('names', { rgba: new Uint8ClampedArray(SIDE * SIDE * 4).fill(128), w: SIDE, h: SIDE }); if (only !== 'names') await ask('deep', { rgba: new Uint8ClampedArray(280 * 210 * 4).fill(128), w: 280, h: 210 }); brain.threads = r.threads;
  })(); p.catch(() => { if (ready === p) ready = null; }); }
  const off = () => { W?.postMessage({ op: 'halt' }); close(fail('stop')); }; o.signal?.addEventListener('abort', off, { once: true });
  try { try { await ready; } catch (e) { if (e.why !== 'lost' || calm) throw e; calm = true; close(); await start({ ...o, signal: o.signal }); } o.progress?.(1); } catch (e) { if (e.why === 'lost') e.why = 'broken'; throw e; } finally { o.signal?.removeEventListener('abort', off); if (hear === o.progress) hear = null; }
}

const pen = {}; /** the picture in another size, as plain dots */
export function dots(img, w, h) {
  let s = img; if (typeof ImageData !== 'undefined' && img instanceof ImageData) { s = pen.src ??= document.createElement('canvas'); s.width = img.width; s.height = img.height; s.getContext('2d').putImageData(img, 0, 0); }
  const c = pen.out ??= document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), sw = s.videoWidth || s.naturalWidth || s.width, sh = s.videoHeight || s.naturalHeight || s.height;
  // shrinking by much in one go skips dots: in between once to twice the size
  if (sw > 2.2 * w || sh > 2.2 * h) { const m = pen.mid ??= document.createElement('canvas'), k = Math.max(w * 2 / sw, h * 2 / sh, 0.25), a = Math.round(sw * k), b = Math.round(sh * k); m.width = a; m.height = b; const q = m.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, a, b); s = m; }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); return g.getImageData(0, 0, w, h).data;
}
/** the size in which the depth net sees a picture: always about as many dots, sides that divide by 14 */
export const shape = (w, h, fine) => { const k = Math.sqrt((fine ? FINE : SMALL).dots / (w * h)), r = v => Math.max(98, Math.min(630, Math.round(v * k / 14) * 14)); return [r(w), r(h)]; };
export const metres = (f, dw, dh, fine) => (fine ? FINE : SMALL).K * (f * dw / Math.sqrt(dw * dh)) ** LENS * (dw / dh) ** BENT;

let line = Promise.resolve();
function look(img, o = {}) {
  const w = img?.videoWidth || img?.naturalWidth || img?.width, h = img?.videoHeight || img?.naturalHeight || img?.height; if (!w || !h) return Promise.reject(fail('empty', 'no picture')); if (!able()) return Promise.reject(fail('old'));
  const t0 = performance.now(), fine = !!o.fine, [dw, dh] = shape(w, h, fine), depth = o.depth !== false, A = dots(img, SIDE, SIDE), B = depth ? dots(img, dw, dh) : null, f = o.f || 0.77 * Math.max(w, h) / w, here = () => { if (o.signal?.aborted) throw fail('stop'); };
  const once = async () => {
    here(); await start({ only: depth ? undefined : ready ? only : 'names' }); here();
    const n = await ask('names', { rgba: A, w: SIDE, h: SIDE }); let dep = null, ms = n.ms; here();
    if (depth) { const d = await ask('deep', { rgba: B, w: dw, h: dh }), k = metres(f, dw, dh, fine); dep = d.dep; for (let i = 0; i < dep.length; i++) dep[i] *= k; ms += d.ms; here(); }
    return { lab: n.lab, dep, dw, dh, ms, all: performance.now() - t0 };
  };
  const job = line.then(async () => { try { return await once(); } catch (e) { if (e.why !== 'lost' && e.why !== 'slow') throw e; close(e); calm = true; try { return await once(); } catch (x) { if (x.why === 'lost') x.why = 'broken'; throw x; } } });
  line = job.catch(() => { }); return job;
}
export const brain = { able, size, start, look, stop: () => close(fail('stop')), threads: 0 };
export default brain;

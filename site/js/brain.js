import { modelsAllowed } from './model-access.js';
import { validModel } from './model-integrity.js';
/* What is in a picture of a room, and how far away: the page's side of brain-worker.js. The picture never leaves the device.
     brain.able()            → can this device do it (WebAssembly with SIMD, unpacking, module workers)
     await brain.size(only)  → MB that still have to be loaded; 0 when everything is kept
     await brain.start({ progress(0…1), signal, only, gpu })  → loads (first time only) and warms up. only: 'names' | 'deep' | 'boxes' for one net
     await brain.look(img, { f, depth, fine, quick, boxes, just, signal })  → { lab, dep, dw, dh, box, ms }
         img    ImageBitmap | ImageData | canvas | video | image, any shape; taken down at once, may be closed right after the call
         f      focal length ÷ width of the picture (without it: a usual main camera)
         fine   true: the distances from a larger picture, a little better, twice the time (for a single photo)
         quick  true: smaller pictures for the distances and the finder, a quarter faster (for many pictures of one room)
         boxes  false: without the finder of things
         just   'boxes': only the finder → { box, ms }, for a picture whose names and distances are known already
         lab    Uint8Array(512 × 512), a name 0…149 (ADE20K) for every dot of the picture squeezed to a square
         dep    Float32Array(dw × dh), metres straight ahead (not along the ray), the lens taken into account; null with depth: false
         box    the things in the picture: [[u0, v0, u1, v1, name, sure, name, sure …], …], places 0…1 from the top left corner, names from USE (Objects365);
                null when the finder is not there. js/things.js makes furniture out of it
     brain.stop()            → ends everything and gives the memory back. look() afterwards starts again by itself, from what is kept
     brain.gpu               → true: the graphics chip does the work. Only when asked for: start({ gpu: true }) or ?chip=1 in the address (CHIP below: for
                               everybody). It is taken when there is one, has given the right answers for a drawn room and was not slower than the
                               processor; if it fails twice, the phone stays with the processor (until the next version of the browser)
   Without work for a minute and a half the worker is closed by itself, so that a phone gets its memory back.
   Errors have a .why: 'old' (this device cannot), 'net' (not loaded), 'stop' (stopped by us), 'broken' (failed twice), 'slow', 'empty'. */
import { ORT, ORT_GPU, NETS } from './brain-files.js';
const KEEP = 'brain-pithami-1', LONG = 90000, REST = 90000, SIDE = 512;
/* what the finder is asked for, of its 366 names: furniture, what stands on it or hangs on the wall, and the pillows that tell a bed from a table */
export const USE = [3, 7, 10, 13, 17, 21, 25, 26, 29, 38, 42, 45, 47, 48, 51, 61, 74, 76, 80, 82, 84, 99, 102, 111, 122, 131, 134, 135, 143, 150, 154, 164, 168, 169, 176, 192, 202, 221, 223, 269, 302, 311, 332];
/* metres = what the net says × K × (focal length ÷ √dots, both in the net's own picture) ^ LENS × (width ÷ height) ^ BENT, for each size its own K.
   Fitted to 24 real rooms with known distances (test/brain-depth.mjs) and 5 rooms whose size is known from their doors (test/brain-lens.mjs), every room counting the same.
   A single picture is still off by about 8 % in the middle, one in ten by more than 20 %: whoever knows a true size in the picture (a door, the height of the camera) should scale by that. */
export const SMALL = { dots: 280 * 210, K: 0.671 }, FINE = { dots: 364 * 280, K: 0.725 }, QUICK = { dots: 252 * 182, K: 0.657 }, LENS = 0.9, BENT = 0.2;
const fail = (why, text) => Object.assign(new Error(text || why), { why });

let can; const able = () => { if (can === undefined) try { can = typeof Worker === 'function' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); if (can) new DecompressionStream('deflate-raw'); /* a browser with these (2023 and later) has module workers too */ } catch { can = false; } return can; };

/* what this phone's graphics chip has shown: [engine and browser, times it failed, passed the check] */
const CHIP = false; /* false until it has been tried on real phones */ let wish = CHIP || /[?&]chip=1\b/.test(location.search);
const MARK = 'pithami.chip', TAG = ORT_GPU[0] + ' ' + (/Chrom\w+\/(\d+)/.exec(navigator.userAgent)?.[1] || ''), chip = { off: false, get() { try { const v = JSON.parse(localStorage.getItem(MARK)); if (v && v[0] === TAG) return v; } catch { /* none */ } return [TAG, 0, 0]; }, set(n, ok) { try { localStorage.setItem(MARK, JSON.stringify([TAG, n, ok])); } catch { /* private */ } } };
/** the chip has failed: from now on without it */
const drop = n => { const v = chip.get(); chip.off = true; if (n) chip.set(v[1] + n, v[2]); brain.gpu = false; };

let W = null, id = 0, ready = null, hear = null, only, skip = '', rest = 0, calm = false; const open = new Map();
function close(e) { clearTimeout(rest); if (W) W.terminate(); W = null; ready = null; for (const q of [...open.values()]) q.no(e || fail('stop')); open.clear(); }
function ask(op, args, give, long = LONG) {
  clearTimeout(rest);
  if (!W) { const w = W = new Worker(new URL('./brain-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => { const m = e.data; if (W !== w) return; if (m.ready) { w.up = true; return; } if ('progress' in m) { hear?.(m.progress); return; } const q = open.get(m.id); if (!q) return; open.delete(m.id); if (m.error) q.no(fail(/^net|fetch|network|load failed/i.test(m.error) ? 'net' : m.name === 'AbortError' ? 'stop' : 'lost', m.error)); else q.yes(m.out); if (!open.size) { clearTimeout(rest); rest = setTimeout(close, REST); } };
    w.onerror = e => { e.preventDefault?.(); if (W === w) close(fail(w.up || e.message ? 'lost' : 'net', e.message || 'worker')); }; /* never came up and says nothing: its file could not be fetched */ w.onmessageerror = w.onerror; }
  return new Promise((yes, no) => { const n = ++id, t = long ? setTimeout(() => close(fail('slow')), long) : 0, end = f => v => { clearTimeout(t); f(v); }; open.set(n, { yes: end(yes), no: end(no) }); W.postMessage({ id: n, op, args }, give || []); });
}
const parts = (k, e, no) => [e, ...Object.keys(NETS).filter(n => (!k || k === n) && n !== no).flatMap(n => NETS[n].parts)];
/* a net that is needed a little later is brought here already, without starting it: nothing that works now is held up */
async function ahead(k) { if (!modelsAllowed()) return; try { const c = await caches.open(KEEP); for (const [f] of NETS[k].parts) { const at = new URL('../' + f, import.meta.url).href; if (await c.match(at)) continue; const r = await fetch(at); if (r.ok && await validModel(f,await r.clone().arrayBuffer())) await c.put(at, r); } } catch { } }
async function size(k, no) { let n = 0; try { const c = await caches.open(KEEP), at = f => c.match(new URL('../' + f, import.meta.url).href), e = wish && !chip.off && chip.get()[1] < 2 && navigator.gpu && WebAssembly.Suspending ? ORT_GPU : await at(ORT_GPU[0]) ? ORT_GPU : ORT; for (const [f, s] of parts(k, e, no)) if (!await c.match(new URL('../' + f, import.meta.url).href)) n += s; } catch { n = parts(k, ORT, no).reduce((s, f) => s + f[1], 0); } return n / 1e6; }

async function start(o = {}) {
  if (!able()) throw fail('old'); if (o.signal?.aborted) throw fail('stop');
  if (ready && (only ? only !== o.only : skip && !o.skip && !o.only)) { await ready.catch(() => { }); ready = null; }                  // some nets are there, now the others too
  if (o.progress) hear = o.progress; if (o.gpu !== undefined) wish = !!o.gpu;
  if (!ready) { only = o.only; skip = o.only ? '' : o.skip || ''; const p = ready = (async () => {
    const known = chip.get(), r = await ask('start', { consent: modelsAllowed(), only, skip, threads: o.threads || (calm ? 1 : 0), gpu: wish && !calm && !chip.off && known[1] < 2 }, null, 0);                // loading may take long: no clock
    brain.gpu = r.gpu; brain.threads = r.threads; brain.boxes = r.boxes;
    if (r.gpu) { // a phone that breaks down here is remembered: the mark is set before and taken away afterwards
      chip.set(known[1] + 1, known[2]); let c; try { c = await ask('check', { use: USE, fresh: !known[2] }, null, 45000); } catch (e) { if (e.why === 'stop') chip.set(known[1], known[2]); throw e; } brain.test = c; chip.set(c.ok ? known[1] : 9, c.ok ? 1 : 0); if (!c.ok) throw fail('lost', 'chip ' + c.why); return;
    }
    const grey = (w, h) => ({ rgba: new Uint8ClampedArray(w * h * 4).fill(128), w, h, use: USE });
    if (!only || only === 'names') await ask('names', grey(SIDE, SIDE)); if (!only || only === 'deep') await ask('deep', grey(280, 210)); if (r.boxes && only !== 'names' && only !== 'deep') await ask('boxes', grey(...frame(3, 4)));
  })(); p.catch(() => { if (ready === p) ready = null; }); }
  const off = () => { W?.postMessage({ op: 'halt' }); close(fail('stop')); }; o.signal?.addEventListener('abort', off, { once: true });
  try { try { await ready; } catch (e) { const g = brain.gpu && (e.why === 'lost' || e.why === 'slow'); if (!g && (e.why !== 'lost' || calm)) throw e; if (g) { console.warn('chip', e.message); drop(0); } else calm = true; close(); await start({ ...o, signal: undefined }); } o.progress?.(1); } catch (e) { if (e.why === 'lost') e.why = 'broken'; throw e; } finally { o.signal?.removeEventListener('abort', off); if (hear === o.progress) hear = null; }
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
const kind = v => v === 'quick' ? QUICK : v ? FINE : SMALL;
export const shape = (w, h, fine) => { const k = Math.sqrt(kind(fine).dots / (w * h)), r = v => Math.max(98, Math.min(630, Math.round(v * k / 14) * 14)); return [r(w), r(h)]; };
/** the size in which the finder of things sees a picture: it was taught on squares */
export const frame = quick => quick === true ? [480, 480] : [640, 640];
export const metres = (f, dw, dh, fine) => kind(fine).K * (f * dw / Math.sqrt(dw * dh)) ** LENS * (dw / dh) ** BENT;

let line = Promise.resolve();
function look(img, o = {}) {
  const w = img?.videoWidth || img?.naturalWidth || img?.width, h = img?.videoHeight || img?.naturalHeight || img?.height; if (!w || !h) return Promise.reject(fail('empty', 'no picture')); if (!able()) return Promise.reject(fail('old'));
  const t0 = performance.now(), fine = o.fine ? true : o.quick ? 'quick' : false, [dw, dh] = shape(w, h, fine), depth = o.depth !== false, just = o.just === 'boxes', A = just ? null : dots(img, SIDE, SIDE), B = depth && !just ? dots(img, dw, dh) : null, find = o.boxes !== false && depth, [bw, bh] = frame(!!o.quick && !o.fine), C = find ? dots(img, bw, bh) : null, f = o.f || 0.77 * Math.max(w, h) / w, here = () => { if (o.signal?.aborted) throw fail('stop'); };
  const once = async () => {
    here(); await start({ only: depth ? undefined : ready ? only : 'names', skip: find ? '' : 'boxes' }); here();
    const long = brain.gpu ? 30000 : LONG, n = just ? { ms: 0 } : await ask('names', { rgba: A, w: SIDE, h: SIDE }, null, long); let dep = null, box = null, ms = n.ms; here();
    if (B) { const d = await ask('deep', { rgba: B, w: dw, h: dh }, null, long), k = metres(f, dw, dh, fine); dep = d.dep; for (let i = 0; i < dep.length; i++) dep[i] *= k; ms += d.ms; here(); }
    if (find && brain.boxes) try { const b = await ask('boxes', { rgba: C, w: bw, h: bh, use: USE }, null, long); box = b.box; ms += b.ms; here(); } catch (e) { if (e.why === 'stop' || !W || brain.gpu) throw e; console.warn('things', e); /* the room can be read without them */ }
    return just ? { box, ms } : { lab: n.lab, dep, dw, dh, box, ms, all: performance.now() - t0 };
  };
  const job = line.then(async () => { for (let n = 0; ;) try { return await once(); } catch (e) { if (e.why !== 'lost' && e.why !== 'slow') throw e; if (brain.gpu) { console.warn('chip', e.message); close(e); drop(1); continue; } if (n++) { if (e.why === 'lost') e.why = 'broken'; throw e; } close(e); calm = true; } });
  line = job.catch(() => { }); return job;
}
export const brain = { able, size, start, ahead, look, stop: () => close(fail('stop')), threads: 0, boxes: false, gpu: false };
export default brain;

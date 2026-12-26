/* From one photo to a room: opening the photo, the way to snap-worker.js, what is kept on the phone, a made-up photo as an example.
   The sums are in snap-geo.js. Nothing here asks the internet for anything. */
import { canvas } from './trace.js';
import { sample } from './appearance.js';
import { quality } from './measure.js';


/* ================= the photo ================= */
/* → { canvas (at most 2,000 dots), w, h, f: the lens in parts of the longer side, 0 when the photo does not say } */
export async function openPhoto(blob) {
  const P = await import('./three/pixels.js'), x = P.exif(await blob.slice(0, 262144).arrayBuffer()), q = await P.load(blob, 2000), [W, H] = q.full, near = (a, b) => Math.abs(a / b - 1) < 0.02;
  /* a photo that was cut has lost what its note says about the lens */ const whole = !x.w || near(Math.max(x.w, x.h) / Math.min(x.w, x.h), Math.max(W, H) / Math.min(W, H)), r = Math.max(W, H) / Math.min(W, H), usual = [4 / 3, 3 / 2, 16 / 9, 1, 20 / 9, 19.5 / 9].some(k => near(r, k));
  return { quality: quality(sample(q.canvas),144), canvas: q.canvas, w: q.canvas.width, h: q.canvas.height, f: q.f35 && whole && usual ? q.f35 * Math.hypot(W, H) / 43.27 / Math.max(W, H) : 0 };
}
/* the reader works on 1,000 dots: enough for the edges of a room, and quick */
function small(c, max = 1000) { const k = Math.min(1, max / Math.max(c.width, c.height)), w = Math.round(c.width * k), h = Math.round(c.height * k), o = canvas(w, h), g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); return { data: g.getImageData(0, 0, w, h).data, w, h }; }
export const read = P => ask('read', { ...small(P.canvas), f: P.f });
/* the worker may have been put to rest or may have died since: then it gets the photo once more */
export async function more(P, name, args) { try { return await ask(name, args); } catch (e) { if (!/^(again|empty)$/.test(e && e.message)) throw e; await ask('take', { ...small(P.canvas), f: P.f }); return ask(name, args); } }

/* The example: always the same furnished room, drawn by the app's own painter from the same corner, lying or upright. Nothing of the person's rooms is in it.
   What the reader makes of it is tested (test/snap-app.mjs): it has to be sure, and right. */
const ROOM = { v: 2, id: 'ex', name: '', type: 'living', poly: [[0, 0], [430, 0], [430, 360], [0, 360]], h: 265, style: 'warm', floor: 'oak', fixed: [], guess: { size: false, door: false, window: false },
  openings: [{ id: 'd1', kind: 'door', wall: 3, at: 190, w: 85, h: 205, sill: 0, hinge: 'b', swing: 'out' }, { id: 'w1', kind: 'window', wall: 0, at: 110, w: 130, h: 120, sill: 90, hinge: 'a', swing: 'out' }],
  items: [['sofa', 175, 47, 0, 205, 92, 83], ['coffee', 180, 158, 0, 100, 55, 40], ['rug', 180, 158, 0, 240, 170, 1], ['plant', 322, 30, 0, 45, 45, 140]].map(([kind, x, y, r, w, d, h], i) => ({ id: 'e' + i, kind, x, y, r, w, d, h })) };
export async function example(tall) {
  const [{ Painter }, B, K] = await Promise.all([import('./three/gl.js'), import('./three/base.js'), import('./share-code.js')]), room = K.clean(ROOM), w = tall ? 1050 : 1400, h = tall ? 1400 : 1050, F = 26 * Math.hypot(w, h) / 43.27, R = Math.PI / 180, e = [398, 150, 328], a = (tall ? -47 : -46) * R, p = (tall ? -7 : -9) * R, z = [Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)];
  const M = B.mul(new Float32Array([2 * F / w, 0, 0, 0, 0, 2 * F / h, 0, 0, 0, 0, -1.01, -1, 0, 0, -20.1, 0]), B.look(e, e.map((v, i) => v + z[i]), [0, 1, 0])), p3 = new Painter(canvas(8, 8), {});
  try { p3.setRoom(room); p3.setItems(room.items, new Map(room.items.map(i => [i.id, { x: i.x, y: i.y, r: i.r, k: 1, lift: 0 }]))); p3.setLight({ alt: 42, lamps: 0 }); const c = await p3.still({ M, eye: e, roof: true }, w, h, 16), o = canvas(w, h); o.getContext('2d').drawImage(c, 0, 0); return { canvas: o, w, h, f: F / Math.max(w, h) }; } finally { p3.end(); }
}
/* ================= kept on this phone ================= */
const KEY = 'pithami.snap', base = () => new Promise((yes, no) => { const q = indexedDB.open('pithami-snap', 1); q.onupgradeneeded = () => q.result.createObjectStore('pic'); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); }), soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
const deal = async (mode, f) => { const d = await soon(base(), 4000); try { return await soon(new Promise((yes, no) => { const x = d.transaction('pic', mode), q = f(x.objectStore('pic')); x.oncomplete = () => yes(q.result); x.onerror = x.onabort = () => no(x.error || new Error('no')); }), 8000); } finally { d.close(); } };
/* bytes, not a file object: older Safari cannot keep those */
let saving = Promise.resolve();
const writePic = async (P, id) => { const blob = await new Promise(r => P.canvas.toBlob(r, 'image/jpeg', 0.9)); if (!blob) throw new Error('no'); const b = await blob.arrayBuffer(); await deal('readwrite', s => s.put({ b, f: P.f, id }, 'now')); };
export const keepPic = (P,id) => saving = saving.catch(()=>{}).then(()=>writePic(P,id));
export const dropPic = () => saving = saving.catch(()=>{}).then(()=>deal('readwrite',s=>s.delete('now'))).catch(()=>{});
export const readPic = async id => { await saving.catch(()=>{}); const q = await deal('readonly', s => s.get('now')); if (!q || !q.b || id && q.id !== id) throw new Error('gone'); const P = await import('./three/pixels.js'), c = (await P.load(new Blob([q.b], { type: 'image/jpeg' }), 2000)).canvas; return { canvas: c, w: c.width, h: c.height, f: q.f }; };
export const readDraft = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.v === 1 ? d : null; } catch { return null; } }, keepDraft = d => { try { localStorage.setItem(KEY, JSON.stringify(d, (k, v) => typeof v === 'number' && v % 1 ? +v.toFixed(5) : v)); return true; } catch { return false; } }, dropDraft = () => { try { localStorage.removeItem(KEY); } catch { } };

/* ================= the worker, as in trace.js ================= */
let W = null, page = typeof Worker === 'undefined', serial = 0, tired = false; const open = new Map();
const here = async (name, args) => { const m = await import('./snap-worker.js'); await new Promise(r => setTimeout(r, 30)); return m.answer(name, args); };
function refuse() { page = true; if (W) { clearTimeout(W.t); W.terminate(); W = null; } for (const q of open.values()) q.lost(); open.clear(); }
function boat() { if (W) return W; W = new Worker(new URL('./snap-worker.js', import.meta.url), { type: 'module' }); W.t = setTimeout(refuse, 9000); W.onmessage = e => { const m = e.data; if (m.up) { clearTimeout(W.t); return; } const q = open.get(m.id); if (!q) return; open.delete(m.id); if (m.error) q.no(new Error(m.error)); else q.yes(m.out); if (tired) rest(); }; W.onerror = e => { if (e.preventDefault) e.preventDefault(); refuse(); }; return W; }
/* if the worker dies the same question goes to the page itself; what the worker knew of the photo is gone then ("empty") */
export function ask(name, args) { tired = false; if (page) return here(name, args); return new Promise((yes, no) => { const id = ++serial, lost = () => here(name, args).then(yes, no); open.set(id, { yes, no, lost }); try { boat().postMessage({ id, name, args }); } catch { open.delete(id); refuse(); lost(); } }); }
/* what everything in the photo is and how far away: two nets that run on the phone. Loaded only when a photo is there */
let eyes = null; export const nets = () => (eyes = eyes || import('./brain.js').then(m => m.brain)).catch(e => { eyes = null; throw e; }), blink = () => { if (eyes) eyes.then(b => b.stop(), () => { }); };
export function rest() { tired = !!W && open.size > 0; if (W && !tired) { clearTimeout(W.t); W.terminate(); W = null; } }

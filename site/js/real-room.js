// The room as the photo shows it, for the page:
//   make(shots, draft, o) → Promise<R | null>   shots: [{ v, pic }]  v a view of view.js, pic its picture: canvas, Blob, ImageBitmap or ImageData. null: no picture of it possible
//   save(id, R) → Promise<bytes>   load(id) → Promise<R | null>   drop(id)   list() → ids      kept on this phone only (IndexedDB), at most 3 MB a room
//   renamed(R, ids) → R   when the finished room gives its things new ids: ids is a Map or an object, old id → new id
// Nothing here leaves the phone.
const DB = 'pithami-real', BOX = 'rooms', MOST = 3e6;

/* ---- pictures to dots and back ---- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
async function dots(pic, most = 1600) {
  if (pic && pic.data && pic.width) return { data: pic.data, w: pic.width, h: pic.height }; let b = pic, own = false; if (typeof Blob !== 'undefined' && pic instanceof Blob) { own = true; b = await picture(pic); }
  const w = b.naturalWidth || b.width, h = b.naturalHeight || b.height, k = Math.min(1, most / Math.max(w, h)), c = sheet(Math.round(w * k), Math.round(h * k)), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, c.width, c.height); if (own && b.close) b.close(); const d = x.getImageData(0, 0, c.width, c.height), r = { data: d.data, w: c.width, h: c.height }; c.width = c.height = 1; return r;
}
async function picture(blob) { try { return await createImageBitmap(blob); } catch (e) { const u = URL.createObjectURL(blob); try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { URL.revokeObjectURL(u); } } }

/* ---- working it out ---- */
let boat = null, turn = 0; const waits = new Map();
function worker() { if (boat) return boat; boat = new Worker(new URL('./real-worker.js', import.meta.url), { type: 'module' }); boat.onmessage = e => { const w = waits.get(e.data.id); waits.delete(e.data.id); if (w) e.data.R ? w[0](e.data.R) : w[1](new Error(e.data.bad)); if (!waits.size) rest(); }; boat.onerror = e => { if (e.preventDefault) e.preventDefault(); for (const w of waits.values()) w[1](new Error('worker')); waits.clear(); rest(); }; return boat; }
/* the worker keeps much memory: away with it as soon as it has nothing to do */
function rest() { if (boat) { boat.terminate(); boat = null; } }
export async function make(shots, draft, o = {}) {
  try {
    const good = shots.filter(s => s && s.v && s.pic), all = async () => { const L = []; for (const s of good) L.push({ v: s.v, img: await dots(s.pic, good.length > 1 ? 1000 : 1600) }); return L; }; if (!good.length) return null; let views = await all(), R = null;
    try { R = await new Promise((y, n) => { const id = ++turn; waits.set(id, [y, n]); worker().postMessage({ id, views, draft, o }, views.map(q => q.img.data.buffer)); views = null; }); } catch (e) { R = (await import('./real.js')).real(await all(), draft, o); delete R.dbg; } // an old browser without such workers: on the page itself
    return R;
  } catch (e) { return null; }
}
export function renamed(R, ids) { const f = id => { const n = ids instanceof Map ? ids.get(id) : ids[id]; return n === undefined ? id : n; }; return { ...R, things: R.things.map(t => ({ ...t, id: f(t.id) })), flat: R.flat.map(f), tones: Object.fromEntries(Object.entries(R.tones || {}).map(([k, v]) => [f(k), v])) }; }

/* ---- keeping it ---- */
const open = () => new Promise((y, n) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(BOX); q.onsuccess = () => y(q.result); q.onerror = () => n(q.error); q.onblocked = () => n(new Error('blocked')); });
const act = async (mode, f) => { const d = await open(); try { return await new Promise((y, n) => { const t = d.transaction(BOX, mode), q = f(t.objectStore(BOX)); t.oncomplete = () => y(q && q.result); t.onerror = t.onabort = () => n(t.error); }); } finally { d.close(); } };
const jpeg = (q, k, size) => new Promise((y, n) => { const c = sheet(q.w, q.h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(q.data.buffer, q.data.byteOffset, q.data.length), q.w, q.h), 0, 0); let e = c; if (size < 1) { e = sheet(Math.round(q.w * size), Math.round(q.h * size)); e.getContext('2d').drawImage(c, 0, 0, e.width, e.height); c.width = c.height = 1; } e.toBlob(b => { e.width = e.height = 1; b ? b.arrayBuffer().then(y, n) : n(new Error('jpeg')); }, 'image/jpeg', k); });
/* positions as whole numbers in 1/50 cm, corners as differences: small, and exact enough for the eye */
const Q = 50, num = v => Math.max(-32767, Math.min(32767, Math.round(v * Q)));
function press(t) { const p = new Int16Array(t.p.length); for (let i = 0; i < p.length; i++) p[i] = num(t.p[i]); const { p: a, ...rest } = t; void a; return { ...rest, p }; }
const loose = t => { const p = new Float32Array(t.p.length); for (let i = 0; i < p.length; i++) p[i] = t.p[i] / Q; return { ...t, p }; };
/** keeps a room; → how many bytes it took, or 0 when it could not be kept */
export async function save(id, R) {
  try {
    const things = R.things.filter(t => t.good).map(press), flat = things.reduce((s, t) => s + t.p.byteLength + t.t.byteLength + t.c.byteLength + t.i.byteLength, 0); let k = 0.82, size = 1, a, b;
    for (;;) { a = await jpeg(R.shell.tex, k, size); b = await jpeg(R.tex, k, size); if (a.byteLength + b.byteLength + flat <= MOST) break; if (k > 0.6) k -= 0.12; else if (size > 0.4) { size /= 2; k = 0.82; } else return 0; }
    const { shell, tex, things: all, dbg, ...rest } = R; void all; void dbg; await act('readwrite', s => s.put({ ...rest, shell: { ...shell, tex: { jpeg: a, w: shell.tex.w, h: shell.tex.h } }, tex: { jpeg: b, w: tex.w, h: tex.h }, things, when: Date.now() }, id)); return a.byteLength + b.byteLength + flat;
  } catch (e) { return 0; }
}
export async function load(id) {
  try {
    const q = await act('readonly', s => s.get(id)); if (!q || q.v !== 1) return null; const back = async s => { const i = await picture(new Blob([s.jpeg], { type: 'image/jpeg' })), c = sheet(s.w, s.h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, s.w, s.h); if (i.close) i.close(); const d = x.getImageData(0, 0, s.w, s.h).data; c.width = c.height = 1; return { data: d, w: s.w, h: s.h }; };
    return { ...q, shell: { ...q.shell, tex: await back(q.shell.tex) }, tex: await back(q.tex), things: q.things.map(loose) };
  } catch (e) { return null; }
}
export const drop = id => act('readwrite', s => s.delete(id)).then(() => true, () => false);
export const list = () => act('readonly', s => s.getAllKeys()).then(k => k || [], () => []);

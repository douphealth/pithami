// The photo of the result page, and what was seen in it, kept on this phone: a phone that falls asleep comes back to the same page, with the photo.
// In the same small store as the photo of snap.js ('pithami-snap'), under its own name, one photo at a time. Nothing leaves the phone.
const NAME = 'result', soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
const base = () => new Promise((yes, no) => { const q = indexedDB.open('pithami-snap', 1); q.onupgradeneeded = () => q.result.createObjectStore('pic'); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); });
async function deal(mode, f) { const d = await soon(base(), 4000); try { return await soon(new Promise((yes, no) => { const x = d.transaction('pic', mode), q = f(x.objectStore('pic')); x.oncomplete = () => yes(q.result); x.onerror = x.onabort = () => no(x.error || new Error('no')); }), 8000); } finally { d.close(); } }

/** keeps the photo and its view (view.js) under the number of the draft */
export async function keepView(id, pic, v) {
  const blob = await new Promise(r => pic.toBlob(r, 'image/jpeg', 0.92)); if (!blob) throw new Error('no'); const { dep, lab, ...rest } = v || {}; // bytes, not a file object: older Safari cannot keep those
  const b = await blob.arrayBuffer(), raw = a => a ? a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength) : null; await deal('readwrite', s => s.put({ id, b, v: v ? { ...rest, dep: raw(dep), lab: raw(lab) } : null }, NAME));
}
/** → { pic: canvas, v } or null when there is none, or when it belongs to another draft */
export async function readView(id) {
  const q = await deal('readonly', s => s.get(NAME)); if (!q || q.id !== id || !q.b) return null; const P = await import('./three/pixels.js'), pic = (await P.load(new Blob([q.b], { type: 'image/jpeg' }), 2000)).canvas;
  return { pic, v: q.v ? { ...q.v, dep: q.v.dep && new Float32Array(q.v.dep), lab: q.v.lab && new Uint8Array(q.v.lab) } : null };
}
export const dropView = () => deal('readwrite', s => s.delete(NAME)).catch(() => { });

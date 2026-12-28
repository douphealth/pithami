/* A sheet of A4 paper in the photo gives the true size of the room. The page's side: hands the photo to sheet-worker.js in small bites.
     await find(P, { lab, dep, dw, dh, q, view, least, letter, signal }) → null | {
         at: the four corners [u, v] in parts of the photo, clockwise,  known: its four sides as entries for o.known: { a, b, cm, err, why: 'sheet' },
         on: 'floor' | 'wall' | 'table' | '?',  eye: { cm, err } | null: height of the lens over the floor when the sheet lies there,
         dist: cm from the lens to its middle,  z: the same straight ahead,  mid: its middle in the photo,  err: doubt of the scale in parts (1 σ), errd: the same for the distance,
         sure: 0 … 1,  f: the lens worked out from the sheet, 0 when it cannot tell,  up: [right, up, ahead] as the lying sheet shows it, uperr: degrees (mostly better than the phone: worth handing to photo()), or null,  form: 'a4' | 'letter' }
     P: { canvas, w, h, f, ferr, up, uperr, eye, full? } as in the brief; full: a canvas or a file with all dots.
     Which way is up must be known: from the phone (P.up), or from the lines of the photo (q: what read() of snap-worker.js gives), or from a finished room (view: r.view of photo()).
     Without any of them the answer is null: four corners alone do not tell a sheet from a tile. Then photo({ …, up: s.up, uperr: s.uperr }, { sheet: s }).
     lab, dep: what the nets saw; without them note pads (the same shape, half the size) cannot be told apart and the answer is more often null.
     least: how sure it must be, usual 0.35; 0.2 when the person has just been asked to lay a sheet down.
   Only a small copy and small pieces are handed over: never the whole photo twice. */
import { unit } from './units.js'; import { turn } from './snap-geo.js';
export const SMALL = 1280; // longer side of the copy that is searched
/** the piece of the photo that is looked at closely: the sheet and a good part of what is around it */
export function boxOf(at, W, H) { const X = at.map(p => p[0] * W), Y = at.map(p => p[1] * H), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), m = 0.45 * Math.max(x1 - x0, y1 - y0) + 12, x = Math.max(0, Math.floor(x0 - m)), y = Math.max(0, Math.floor(y0 - m)); return { x, y, w: Math.min(W, Math.ceil(x1 + m)) - x, h: Math.min(H, Math.ceil(y1 + m)) - y }; }

/* ---------- the dots ---------- */
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/* half the size again and again: one great step would skip dots */
function less(c, w, h) { let s = c, sw = c.width, sh = c.height; while (sw > 2.1 * w) { const a = Math.round(sw / 2), b = Math.round(sh / 2), o = canvas(a, b), g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, a, b); if (s !== c) s.width = 0; s = o; sw = a; sh = b; } const o = canvas(w, h), g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); if (s !== c) s.width = 0; const d = g.getImageData(0, 0, w, h).data; o.width = 0; return d; }
function piece(c, b) { const o = canvas(b.w, b.h), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, -b.x, -b.y); const d = g.getImageData(0, 0, b.w, b.h).data; o.width = 0; return { ...b, data: d }; }
async function whole(P) { const f = P.full; if (f && f.getContext) return [f, false]; if (f && f.arrayBuffer) try { const { load } = await import('./three/pixels.js'), c = (await load(f, 4096)).canvas, k = c.width / c.height / (P.w / P.h); if (k > 0.98 && k < 1.02) return [c, true]; c.width = 0; } catch (e) { console.warn('full photo', e); } return [P.canvas, false]; }

/* ---------- the worker; where a browser refuses it, the page does the sums itself ---------- */
let W = null, page = typeof Worker === 'undefined', serial = 0; const open = new Map();
const here = async (name, args) => { const m = await import('./sheet-worker.js'); await new Promise(r => setTimeout(r, 20)); return m.answer(name, args); };
function shut(all) { if (W) { clearTimeout(W.t); W.terminate(); W = null; } if (all) page = true; for (const q of open.values()) all ? q.lost() : q.no(new Error('stop')); open.clear(); }
function boat() { if (W) return W; W = new Worker(new URL('./sheet-worker.js', import.meta.url), { type: 'module' }); W.t = setTimeout(() => shut(true), 9000); W.onmessage = e => { const m = e.data; if (m.up) { clearTimeout(W.t); return; } const q = open.get(m.id); if (!q) return; open.delete(m.id); if (m.error) q.no(new Error(m.error)); else q.yes(m.out); }; W.onerror = e => { if (e.preventDefault) e.preventDefault(); shut(true); }; return W; }
const ask = (name, args) => page ? here(name, args) : new Promise((yes, no) => { const id = ++serial, lost = () => here(name, args).then(yes, no); open.set(id, { yes, no, lost }); try { boat().postMessage({ id, name, args }); } catch { open.delete(id); shut(true); lost(); } });

/* the way the photo was taken: what the phone said, else what the finished room says (view.js: the third row of R is up, seen from the camera) */
function held(P, v, q) { const S = Math.max(P.w, P.h); if (P.up) return { f: P.f, ferr: P.ferr, up: P.up, uperr: P.uperr }; if (q && q.length > 3) { const T = turn(q); return { f: P.f || Math.exp(q[0]), ferr: P.f ? P.ferr : 0.06, up: [T[1], T[4], -T[7]], uperr: P.f ? 1.8 : 2.5 }; } if (!v || !v.R) return null; return { f: P.f || v.fx * P.w / S, ferr: P.f ? P.ferr : 0.08, up: [v.R[6], v.R[7], v.R[8]], uperr: P.f ? 2.5 : 3.5 }; }
export async function find(P, o = {}) {
  const how = held(P, o.view, o.q); if (!how) return null;
  const [c, own] = await whole(P), stop = () => { if (o.signal && o.signal.aborted) throw Object.assign(new Error('stop'), { why: 'stop' }); }; try {
    const w = c.width, h = c.height, S = Math.max(w, h), k = Math.max(1, S / SMALL), a = { S, W: w, H: h, k, ...how, least: o.least, eye: P.eye, lab: o.lab, dep: o.dep, dw: o.dw, dh: o.dh, letter: o.letter ?? unit() === 'ft' }, sw = Math.round(w / k), sh = Math.round(h / k);
    const s = await ask('seek', { ...a, lab: null, dep: null, data: less(c, sw, sh), w: sw, h: sh }); stop(); if (!s.list.length) return null;
    const parts = s.list.map(q => piece(c, boxOf(q.at, w, h))), r = await ask('judge', { ...a, list: s.list, parts }); stop(); return r.sheet;
  } finally { if (own) c.width = 0; if (!open.size && W) shut(false); }
}
export default { find };

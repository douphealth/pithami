/* The second, exact look at a photo: the page's side of big-worker.js. The first look (brain.js) takes seconds and is off by about 8 % in the size and bends walls by 5 %;
   this net is off by 2 to 4 % and bends by 2 to 3 % (171 photos of rooms with true distances, lab/dep9.mjs), but it has to be fetched once (187 MB) and works for a quarter of a minute or more.
     big.able()                        → can this phone do it (and has it not broken down at it twice)
     await big.kept()                  → is everything on the phone already
     big.MB                            → how much has to be fetched
     await big.fetch({ progress, signal })          → into the store of the phone; only after the person said yes
     await big.look(img, { f, progress, signal })   → { dep, dw, dh } like brain.look(): metres straight ahead; f: focal length ÷ width
     big.wait()                        → about how many seconds it takes here, 0: never tried
   Errors have a .why: 'net', 'stop', 'full' (no room on the phone), 'broken'. Its worker is closed after every look, so all of its memory goes back at once. */
import { PARTS, BYTES } from './big-files.js';
import { squares } from './big-graph.js';
import { brain, dots } from './brain.js';
const KEEP = 'big-pithami-1', MARK = 'pithami.big', TAG = '1 ' + (/(?:Chrom\w+|Version|Firefox)\/(\d+)/.exec(navigator.userAgent)?.[1] || ''), at = f => new URL('../' + f, import.meta.url).href, MOST = 768, LESS = 588, SLOW = 60, fail = (why, text) => Object.assign(new Error(text || why), { why });
/* [version, times it broke down with the page, seconds it took the last time, reckoned for a picture of MOST squares]. Where that is more than SLOW the next picture is made of fewer squares:
   a third less time, and the walls are off by 5.3 % and not 4.2 % in the middle (69 rooms) */
const mark = { get() { try { const v = JSON.parse(localStorage.getItem(MARK)); if (v && v[0] === TAG) return v; } catch { /* none */ } return [TAG, 0, 0]; }, set(n, s) { try { localStorage.setItem(MARK, JSON.stringify([TAG, n, s])); } catch { /* private */ } } };
const able = () => brain.able() && self.crossOriginIsolated && !(navigator.deviceMemory < 4) && (navigator.hardwareConcurrency || 4) > 3 && mark.get()[1] < 2;
async function kept() { try { const c = await caches.open(KEEP); return (await Promise.all(PARTS.map(p => c.match(at(p[0]))))).every(Boolean); } catch { return false; } }
/** a worker for one job, closed when it is done or stopped */
function job(op, args, o, give) {
  if (o.signal?.aborted) return Promise.reject(fail('stop')); return new Promise((yes, no) => {
    const w = new Worker(new URL('./big-worker.js', import.meta.url), { type: 'module' }), end = f => v => { o.signal?.removeEventListener('abort', off); w.terminate(); f(v); }, off = () => end(no)(fail('stop')); o.signal?.addEventListener('abort', off, { once: true });
    w.onmessage = e => { const m = e.data; if ('progress' in m) { o.progress?.(m.progress); return; } if (m.id !== 1) return; if (m.error) end(no)(fail(m.name === 'AbortError' ? 'stop' : m.name === 'QuotaExceededError' ? 'full' : /^net|fetch|network|load failed/i.test(m.error) ? 'net' : 'broken', m.error)); else end(yes)(m.out); };
    w.onerror = e => { e.preventDefault?.(); end(no)(fail(e.message ? 'broken' : 'net', e.message || 'worker')); }; w.onmessageerror = w.onerror; w.postMessage({ id: 1, op, args }, give || []);
  });
}
async function get(o = {}) { try { const s = await navigator.storage?.estimate?.(); if (s && s.quota - s.usage < BYTES * 1.1 && !await kept()) throw fail('full'); navigator.storage?.persist?.().catch(() => { }); } catch (e) { if (e.why) throw e; } await job('fetch', { consent: true }, o); }
async function look(img, o = {}) {
  const w = img.videoWidth || img.naturalWidth || img.width, h = img.videoHeight || img.naturalHeight || img.height, [gw, gh] = squares(w, h, o.most || (mark.get()[2] > SLOW ? LESS : MOST)), dw = 14 * gw, dh = 14 * gh, rgba = dots(img, dw, dh), f = o.f || 0.77 * Math.max(w, h) / w; brain.stop(); // the first nets give their memory back
  const [, n, was] = mark.get(); mark.set(n + 1, was); let r; try { r = await job('run', { pics: [{ rgba, gw, gh }], want: o.threads, ...(o.last ? { last: o.last, up: o.up } : {}) }, o, [rgba.buffer]); } catch (e) { mark.set(e.why === 'broken' ? n + 1 : n, was); throw e; } mark.set(0, Math.max(1, Math.round(r.ms / 1000 * MOST / (gw * gh))));
  /* metres = what the net says × focal length in dots of its own picture ÷ 300; the picture is hardly ever pressed by more than a hundredth */ const { dep, w: a, h: b } = r.out[0], k = f * Math.sqrt(dw * dh * w / h) / 300; for (let i = 0; i < dep.length; i++) dep[i] *= k; return { dep, dw: a, dh: b, ms: r.ms, steps: r.steps, threads: r.threads };
}
export const big = { able, kept, fetch: get, look, MB: Math.round(BYTES / 1e6), wait: () => { const s = mark.get()[2]; return s > SLOW ? s * LESS / MOST : s; } };
export default big;

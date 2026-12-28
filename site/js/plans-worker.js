/* The worker of "a better arrangement": { id, room, o } comes in, { id, out } goes back for every answer (the last one has out.end), or { id, error }. Also imported by the page itself when a browser refuses workers. */
import { plans } from './plans.js';
/* on the page: in small bites, so that the finger is never held up. give(out); go(): still wanted? */
export async function seek(q, give, go) { let t = performance.now(); for (const x of plans(q.room, q.o)) { if (x) give(x); if (performance.now() - t > 9) { await new Promise(r => setTimeout(r)); if (!go()) return; t = performance.now(); } } }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = e => { const q = e.data; try { for (const x of plans(q.room, q.o)) if (x) self.postMessage({ id: q.id, out: x }); } catch (x) { self.postMessage({ id: q.id, error: String(x && x.stack || x) }); } }; self.postMessage({ ready: 1 }); }

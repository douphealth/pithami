/* The worker of the ideas: { id, room, who, where } comes in, one { id, out } goes back for every bunch of ideas, then { id, end: 1 } or { id, error }.
   { stop: id } ends a search between two bites. Also imported by the page itself when a browser refuses workers. */
import { search } from './ideas.js';
/* a short rest, so that a "stop" can come in; a message is quicker than a timer */
const C = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), Q = []; if (C) C.port1.onmessage = () => { const f = Q.shift(); if (f) f(); };
const rest = () => new Promise(r => { if (C) { Q.push(r); C.port2.postMessage(0); } else setTimeout(r); });
/* give(out) for every bunch; go(): still wanted? */
export async function hunt(q, give, go, bite = 14) { let t = performance.now(); for (const x of search(q.room, { who: q.who, where: q.where })) { if (x) { give(x); await rest(); if (!go()) return false; t = performance.now(); } else if (performance.now() - t > bite) { await rest(); if (!go()) return false; t = performance.now(); } } return true; }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let now = 0; self.onmessage = async e => { const q = e.data; if (q.stop) { if (now === q.stop) now = 0; return; } now = q.id; try { if (await hunt(q, out => self.postMessage({ id: q.id, out }), () => now === q.id)) self.postMessage({ id: q.id, end: 1 }); } catch (x) { self.postMessage({ id: q.id, error: String(x && x.stack || x) }); } };
  self.postMessage({ ready: 1 });
}

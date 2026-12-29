/* The worker's side of the engine. Also imported by the page itself when a browser refuses workers. */
import { fitNow, checkNow } from './core.js';
import { search } from './layouts.js';
import { reach } from './move-in.js';
const rest = () => new Promise(r => setTimeout(r));
/* go(): still wanted? The search stops between two bites as soon as it is not. */
export async function answer(name, args, go) {
  if (name === 'fit') return fitNow(...args); if (name === 'check') return checkNow(...args); if (name === 'reach') return reach(...args);
  let t = performance.now(), x; for (x of search(...args)) if (!x && performance.now() - t > 25) { await rest(); if (!go()) return null; t = performance.now(); } return x ? x.done : [];
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const stopped = new Set(); self.onmessage = async e => {
    const { id, name, args, stop } = e.data; if (stop) { stopped.add(stop); return; }
    /* whatever happens, the page gets one answer: the result or an error */
    try { const out = await answer(name, args, () => !stopped.has(id)), cells = name === 'fit' && out && out.map && out.map.cells; self.postMessage({ id, name, out }, cells ? [cells.buffer] : []); } catch (x) { self.postMessage({ id, name, out: null, error: String(x && x.stack || x) }); } stopped.delete(id);
  };
  self.postMessage({ ready: 1 });
}

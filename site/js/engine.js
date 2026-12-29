/* The page's side of the engine. Every question goes to a worker; if the browser refuses workers, the same code runs here in small bites.
   A newer question of the same kind replaces the older one: the older promise then gives null, which means "forget it".
   If the worker fails at a question, the page tries once itself; if that fails too, the promise is rejected. */
const run = { fit: null, check: null, layouts: null, reach: null }, next = { fit: null, check: null, layouts: null, reach: null }; let page = typeof Worker === 'undefined', serial = 0; const lanes = {};
const clean = v => JSON.parse(JSON.stringify(v));

function lane(name) { // layouts has its own worker, so a long search never holds up an answer
  const k = name === 'layouts' ? 'deep' : 'quick'; if (lanes[k]) return lanes[k];
  const w = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' }), L = lanes[k] = { w, up: false }; L.t = setTimeout(() => { if (!L.up) refuse(); }, 6000);
  w.onmessage = e => { L.up = true; clearTimeout(L.t); const m = e.data; if (m.name) finish(m.name, m.id, m.out, m.error); }; w.onerror = e => { if (e.preventDefault) e.preventDefault(); refuse(); }; w.onmessageerror = refuse; return L;
}
function refuse() { if (page) return; page = true; for (const k in lanes) { clearTimeout(lanes[k].t); lanes[k].w.terminate(); delete lanes[k]; } for (const n in run) if (run[n]) here(run[n]); }
function finish(name, id, out, error) { const j = run[name]; if (!j || j.id !== id) return; if (error && !j.old) { console.warn('engine', name, error); if (!j.again && !page) { j.again = true; here(j); return; } } run[name] = null; if (j.old) j.yes(null); else if (error) j.no(new Error(name + ': ' + error)); else j.yes(out); if (next[name]) { const q = next[name]; next[name] = null; start(q); } }
async function here(j) { let out = null, error; try { const E = await import('./engine-worker.js'); await new Promise(r => setTimeout(r)); out = await E.answer(j.name, j.args, () => !j.old); } catch (e) { error = String(e); } finish(j.name, j.id, out, error); }
function start(j) { run[j.name] = j; if (!page) try { lane(j.name).w.postMessage({ id: j.id, name: j.name, args: j.args }); return; } catch (e) { refuse(); return; } here(j); }
function ask(name, ...args) {
  return new Promise((yes, no) => { const j = { id: ++serial, name, args: clean(args), yes, no, old: false }; if (!run[name]) { start(j); return; } run[name].old = true; if (name === 'layouts' && !page) lanes.deep.w.postMessage({ stop: run[name].id }); if (next[name]) next[name].yes(null); next[name] = j; });
}
export const fit = (room, item) => ask('fit', room, item);
export const check = room => ask('check', room);
/* → true: a way was found, false: none, null: the question does not apply */
export const reach = (room, item) => ask('reach', room, item);
export const layouts = room => ask('layouts', room);
/* start the worker before the first question, when the page has nothing else to do */
export const warm = () => { if (!page) try { lane('fit'); } catch { page = true; } };

/* Every engine call goes through a real second thread, with the real message copying and handing over of memory.   node engine-worker.mjs
   Node's thread gets the few names a browser worker has; engine.js and engine-worker.js run unchanged. */
import { Worker as Thread } from 'node:worker_threads';
let started = 0, breakNext = '', bad = 0; const seen = [], live = new Set(), box = `const { parentPort, workerData } = require('node:worker_threads'); globalThis.self = globalThis; globalThis.WorkerGlobalScope = class { static [Symbol.hasInstance]() { return true; } }; self.postMessage = (m, t) => parentPort.postMessage(m, t); import(workerData).then(() => parentPort.on('message', data => self.onmessage({ data })));`;
globalThis.Worker = class {
  constructor(url) { started++; this.t = new Thread(box, { eval: true, workerData: String(url) }); live.add(this.t); this.t.on('message', data => { if (data.name) seen.push(data.name + (data.error ? ' error' : '')); this.onmessage({ data }); }); this.t.on('error', e => this.onerror({ message: String(e) })); }
  postMessage(m) { if (breakNext && m.name === breakNext) { breakNext = ''; m = { ...m, args: [null] }; } this.t.postMessage(m); }
  terminate() { live.delete(this.t); this.t.terminate(); }
};
const ok = (name, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', name, more); }, quiet = async f => { const w = console.warn; console.warn = () => { }; try { return await f(); } finally { console.warn = w; } };
const E = await import('../site/js/engine.js'), { fitNow, checkNow } = await import('../site/js/core.js'), { search } = await import('../site/js/layouts.js'), { firstRoom, make } = await import('../site/js/fit.js');
const wait = (p, ms = 60000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer')), ms).unref())]), plain = v => JSON.stringify(v), same = (a, b) => plain(a) === plain(b), it = (kind, x, y, r = 0) => ({ ...make(kind), id: kind, x, y, r });
const room = { ...firstRoom(500, 400), items: [it('sofa', 250, 200), it('tv', 250, 380, 180), it('coffee', 250, 290), it('dining', 440, 330), it('bookcase', 485, 60, 90)] }, chair = it('armchair', 0, 0), direct = r => { let out; for (const x of search(r)) if (x) out = x.done; return out; }, call = k => k === 'fit' ? E.fit(room, chair) : E[k](room), KIND = ['fit', 'check', 'layouts'];

const f = await wait(E.fit(room, chair)); ok('fit', f && f.map.cells instanceof Uint8Array && same(f, fitNow(room, chair)), f.state + ' ' + f.map.cells.length + ' cells'); ok('fit again (its memory was handed over)', same(f, await wait(E.fit(room, chair))));
const c = await wait(E.check(room)); ok('check', same(c, checkNow(room)), c.warnings.length + ' warnings, way ' + c.walk.cm); const L = await wait(E.layouts(room)); ok('layouts', Array.isArray(L) && L.length > 0 && same(L, direct(room)), L.map(o => o.goal + ' ' + o.gain.key + ' ' + o.gain.from + ' to ' + o.gain.to).join(', ')); ok('layouts of an empty room', same(await wait(E.layouts(firstRoom())), []));
ok('all answers came from two threads', started === 2 && seen.length === 5 && !seen.some(s => s.includes('error')), seen.join(' '));
/* newer replaces older */
for (const k of KIND) { const [x, y, z] = await wait(Promise.all([call(k), call(k), call(k)])); ok('three quick calls of ' + k, x === null && y === null && z !== null); }
/* a long search does not hold up a quick answer */
{ let done = false; const p = E.layouts(room).then(() => { done = true; }), t = performance.now(); await wait(E.check(room)); ok('check answers while layouts is searching', !done, (performance.now() - t).toFixed(0) + ' ms'); await wait(p); }
/* the thread fails once: the page answers itself. Nonsense everywhere: a clear refusal, never silence */
for (const k of KIND) { breakNext = k; const n = seen.length, v = await quiet(() => wait(call(k))); ok(k + ' after a fault in the thread', v !== null && seen.slice(n).includes(k + ' error')); }
for (const k of KIND) { const e = await quiet(() => wait(E[k]({ nonsense: 1 }, null)).then(() => null, x => x)); ok(k + ' with nonsense is rejected', e && e.message.startsWith(k + ':'), e ? e.message.split('\n')[0] : ''); }
ok('and works afterwards', (await wait(E.check(room))).walk.cm === c.walk.cm); for (const t of live) await t.terminate(); console.log(bad ? bad + ' BAD' : 'all right'); process.exit(bad ? 1 : 0);

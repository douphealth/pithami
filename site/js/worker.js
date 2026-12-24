/* one processor core's share of the layout search */
import { runJob } from './solve.js';
onmessage = e => { const { id, job } = e.data; let t = 0; for (const x of runJob(job)) { if (x.done) postMessage({ id, ...x }); else if (Date.now() - t > 220) { t = Date.now(); postMessage({ id, items: x.items, tried: x.tried }); } } };

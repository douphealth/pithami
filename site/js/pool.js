/* Shares the layout jobs between processor cores. Falls back to the page itself, in small bites, when workers are not there. */
import { jobs, runJob, best } from './solve.js';
import { TYPES } from './catalog.js';
const cores = () => Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
export class Pool {
  constructor() { this.w = []; this.wait = []; this.run = new Map(); this.id = 0; this.ok = typeof Worker !== 'undefined'; }
  open() { if (!this.ok || this.w.length) return; try { for (let i = 0; i < cores(); i++) { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.free = true; w.onmessage = e => { const j = this.run.get(e.data.id); if (!j) return; if (e.data.done) { this.run.delete(e.data.id); w.free = true; j.yes(e.data); this.next(); } else if (j.on) j.on(e.data); }; w.onerror = e => { e.preventDefault(); this.fail(); }; this.w.push(w); } } catch (e) { this.fail(); } }
  fail() { this.ok = false; this.w.forEach(w => w.terminate()); this.w = []; const L = [...this.run.values(), ...this.wait]; this.run.clear(); this.wait = []; for (const j of L) here(j); }
  next() { while (this.wait.length) { const w = this.w.find(x => x.free); if (!w) return; const j = this.wait.shift(), id = ++this.id; w.free = false; this.run.set(id, j); w.postMessage({ id, job: j.job }); } }
  job(job, on) { return new Promise(yes => { const j = { job, on, yes }; if (!this.ok) here(j); else { this.wait.push(j); this.next(); } }); }
  close() { this.w.forEach(w => w.terminate()); this.w = []; this.run.clear(); this.wait = []; this.dead = true; }
  async propose(room, items, o = {}) { // three plans, each different from the ones before
    this.open(); const goals = TYPES[room.type].goals, plans = [], n = items.length; let tried = 0, doneJobs = 0; const all = goals.length * 7; for (let g = 0; g < goals.length; g++) { const J = jobs(room, items, goals[g], g, plans.map(p => p.items), o.power || 1), live = new Map(); const R = await Promise.all(J.map((j, i) => this.job(j, x => { live.set(i, x.tried); if (o.on) o.on({ goal: goals[g], g, items: x.items, tried: tried + [...live.values()].reduce((a, b) => a + b, 0), part: (g + Math.min(0.95, doneJobs / J.length)) / goals.length }); }).then(r => { doneJobs++; live.set(i, r.tried); return r; }))); doneJobs = 0; if (this.dead) return null; R.forEach(r => { tried += r.tried; }); plans.push(best(R)); if (o.plan) o.plan(plans[g], g); } return { plans, tried };
  }
}
let queue = Promise.resolve(); const here = j => { queue = queue.then(async () => { let last = performance.now(), x; for (x of runJob(j.job)) { if (!x.done && performance.now() - last > 40) { if (j.on) j.on(x); await new Promise(r => setTimeout(r)); last = performance.now(); } } j.yes(x); }); };

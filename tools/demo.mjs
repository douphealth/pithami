/* Works out the three plans of the opening room with the app's own engine and writes site/js/demo.js.
   Run again after a change in the engine: node demo.mjs */
import fs from 'fs'; import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import { fileURLToPath } from 'url';
import { sampleLiving } from '../site/js/samples.js'; import { jobs, runJob, best } from '../site/js/solve.js'; import { TYPES } from '../site/js/catalog.js';
if (!isMainThread) { let x; for (x of runJob(workerData)); parentPort.postMessage(x); }
else {
  const room = sampleLiving(), plans = []; const run = j => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: j }); w.on('message', ok); w.on('error', no); });
  for (const [g, goal] of TYPES.living.goals.entries()) { const L = jobs(room, room.items, goal, g, plans.map(p => p.items), +process.argv[2] || 2), R = []; let i = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < L.length) R.push(await run(L[i++])); })); const p = best(R); plans.push(p); console.log(goal, p.total, 'walk', Math.round(p.walk), 'e', p.e.toFixed(1), 'issues', p.issues, R.map(r => r.val.toFixed(0)).join(' ')); }
  const slim = plans.map(p => ({ goal: p.goal, total: p.total, walk: p.walk, circle: p.circle, seats: p.seats, litres: p.litres, light: p.light, issues: p.issues, cards: p.cards, change: p.change, items: p.items.map(i => ({ ...i, x: Math.round(i.x * 10) / 10, y: Math.round(i.y * 10) / 10 })) }));
  fs.writeFileSync(new URL('../site/js/demo.js', import.meta.url), '/* made by tools/demo.mjs with the same engine the app uses */\nexport const DEMO = ' + JSON.stringify(slim) + ';\n');
}

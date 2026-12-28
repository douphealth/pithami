/* Writes the made-up photos: node snap-render.mjs <how many> <seed> <set name>. Nothing else on port 8841. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve, chrome } from './snap-kit.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [n = 20, seed = 1, set = 'a'] = process.argv.slice(2), OUT = path.join(HERE, 'snap-shots', set); fs.mkdirSync(OUT, { recursive: true });
const S = await serve(8841, (u, b) => fs.writeFileSync(path.join(OUT, path.basename(u)), b)), C = await chrome({ width: 400, height: 300 }), t0 = Date.now();
try {
  await C.goto(S.url + 't/', 500); const N = await C.js(`const T = window.T = await import('/t/snap-truth.js'); window.L = T.specs(${+n}, ${+seed}); return L.length`);
  for (let i = 0; i < N; i++) { await C.js(`const s = L[${i}], c = await T.shoot(s), b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95)); await fetch('/p/' + s.i + '.jpg', { method: 'POST', body: b }); await fetch('/p/' + s.i + '.json', { method: 'POST', body: JSON.stringify(s) }); return 1`); if (i % 10 === 0) console.log(i, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); if (Date.now() - t0 > 500e3) break; }
} catch (e) { console.log(e.message); } finally { console.log(C.errors.slice(0, 5)); await C.close(); S.end(); }

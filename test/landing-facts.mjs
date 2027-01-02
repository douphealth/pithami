/* What the first page claims about the sofa and the two doors, asked again from the sums of the app. */
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { pass } from '../site/js/path.js'; import { preset, measure } from '../site/js/quick-fit.js'; import { KINDS } from '../site/js/catalog.js';
const K = KINDS.sofa, s = [K.w[2], K.d[2], K.h[2]], at = w => pass({ kind: 'door', w, h: 205 }, s, 3); assert.deepEqual(s, [228, 95, 83]);
assert.equal(at(80).state, 'no'); const r = at(90); assert.equal(r.state, 'fits'); assert(Math.abs(r.air - 3.5) < 0.06, 'free on each side: ' + r.air); assert.equal(r.way.up, 1, 'on its side');
const m = measure(preset('sofa')); assert.deepEqual([preset('sofa').W, preset('sofa').D, m.across, m.depth, m.state], [320, 260, 92, 165, 'fits']);
for (const [f, a, b] of [['el', '3,5 εκ.', '228 × 95 × 83'], ['en', '3.5 cm', '228 × 95 × 83']]) { const h = fs.readFileSync(new URL('../site/' + f + '/index.html', import.meta.url), 'utf8'); assert(h.includes(a) && h.includes(b), f); }
console.log('landing facts OK: 80 cm no, 90 cm on its side with ' + r.air.toFixed(1) + ' cm');

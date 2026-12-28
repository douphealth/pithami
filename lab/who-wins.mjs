// which of the readings in pick() wins, and what it brings:  node who-wins.mjs   (a copy of scan-room.js that tells, in lab/tmp-js)
import fs from 'node:fs'; import path from 'node:path';
const HERE = new URL('.', import.meta.url).pathname.slice(1), JS = HERE + 'tmp-js/'; fs.rmSync(JS, { recursive: true, force: true }); fs.cpSync(HERE + '../app/site/js', JS, { recursive: true });
let s = fs.readFileSync(JS + 'scan-room.js', 'utf8'); const a = 'return L.reduce((b, q) => q.v < b.v - 0.004 ? q : b).out;'; if (!s.includes(a)) throw 1; s = s.replace(a, 'const win = L.reduce((b, q) => q.v < b.v - 0.004 ? q : b); globalThis.WINS.push({ n: L.length, i: L.indexOf(win), v: L.map(q => +q.v.toFixed(3)) }); return win.out;'); fs.writeFileSync(JS + 'scan-room.js', s); globalThis.WINS = [];
let m = fs.readFileSync(HERE + 'sides3.mjs', 'utf8').replaceAll('../app/site/js/', './tmp-js/'); fs.writeFileSync(HERE + 'tmp-sides.mjs', m); process.argv[2] = 'lebombo,lythwood_room,small_empty_house,hotel_room'; await import('./tmp-sides.mjs');
for (const w of WINS) console.log('WIN', w.i, 'of', w.n, w.v.join(' '));

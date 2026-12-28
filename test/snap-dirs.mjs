/* First step alone: are the lens and the way the phone was held right? node snap-dirs.mjs <set> */
import { list, photo, truth } from './snap-lib.mjs'; import { jobs } from '../site/js/snap-worker.js';
const [set = 'a', n = 1000] = process.argv.slice(2), D = 57.29578; let ok = 0, any = 0, all = 0; const T = [0, 0, 0];
for (const s of list(set).slice(0, +n)) {
  const p = photo(s), t = truth(s), o = jobs.read({ ...p, f: s.tell ? Math.exp(t.q[0]) : 0 }), e = q => { const a = (q[1] - t.q[1]) * D, y = Math.abs(a - Math.round(a / 90) * 90); return [Math.abs(q[0] - t.q[0]), y, Math.abs(q[2] - t.q[2]) * D, Math.abs(q[3] - t.q[3]) * D]; }, good = q => { const x = e(q); return x[0] < 0.12 && x[1] < 1.5 && x[2] < 1.5 && x[3] < 1; };
  const k = o.D.findIndex(d => good(d.q)); all++; if (k === 0) ok++; if (k >= 0) any++; o.time.forEach((v, i) => T[i] += v);
  console.log(String(s.i).padStart(3), s.tell ? 'lens' : '    ', 'k', k, 'L', o.L.length, o.D.slice(0, 3).map(d => d.v.toFixed(2) + ' [' + e(d.q).map((v, i) => v.toFixed(i ? 1 : 2)).join(' ') + ']').join('  '));
}
console.log('first', ok, 'any', any, 'of', all, 'ms', T.map(v => (v / all).toFixed(0)).join(' '));

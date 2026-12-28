/* Second step alone: is the true edge among the places where lines gather? node snap-tops.mjs <set> <how many tops> */
import { list, photo, truth } from './snap-lib.mjs'; import { jobs, gradient, gather, peaks } from '../site/js/snap-worker.js'; import { box, edges } from '../site/js/snap-geo.js';
const [set = 'a', K = 16, n = 1000] = process.argv.slice(2), D = 57.29578, C = {};
for (const s of list(set).slice(0, +n)) {
  const p = photo(s), t = truth(s), G = gradient(p.data, p.w, p.h), M = gather(G, t.q), B = box(t.q), E = edges(t.q, t.hx, t.hy), ln = id => { const e = E.find(e => e.id === id); return e ? Math.hypot(e.p[0] - e.r[0], e.p[1] - e.r[1]) : 0; };
  const want = { FB: ['al', -Math.atan(1 / B.d)], CB: ['al', Math.atan(B.c / B.d)], FR: ['bR', -Math.atan(1 / B.b)], CR: ['bR', Math.atan(B.c / B.b)], FL: ['bL', -Math.atan(1 / B.a)], CL: ['bL', Math.atan(B.c / B.a)], VR: ['ga', Math.atan(B.b / B.d)], VL: ['ga', -Math.atan(B.a / B.d)] }, o = [];
  for (const id in want) { if (ln(id) < 0.08) continue; const [w, r] = want[id], at = r * D, L = peaks(M.P[w], +K, id[0] === 'F' ? -89 : id[0] === 'C' ? 0 : id === 'VL' ? -89 : 0, id[0] === 'F' ? 0 : id[0] === 'C' ? 89 : id === 'VL' ? 0 : 89), i = L.findIndex(x => Math.abs(x.at - at) < 0.5); (C[id] ||= [0, 0, 0, 0]); C[id][0]++; if (i >= 0) C[id][1]++; if (i >= 0 && i < 8) C[id][2]++; if (i === 0) C[id][3]++; o.push(id + ' ' + i); }
  if (process.argv[5]) console.log(s.i, o.join('  '));
}
for (const id in C) console.log(id, 'seen', C[id][0], 'among', K, ':', C[id][1], ' among 8:', C[id][2], ' first:', C[id][3]);

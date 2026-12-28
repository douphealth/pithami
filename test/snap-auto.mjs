/* The whole reader without a finger, against the truth: node snap-auto.mjs <set> [how many] [show | quiet] */
import path from 'node:path'; import { list, photo, truth, errors, draw, sheet, SHOTS } from './snap-lib.mjs'; import { answer } from '../site/js/snap-worker.js';
const [set = 'a', n = 1000, show = ''] = process.argv.slice(2), R = [], pics = []; let T = null;
for (const s of list(set).slice(0, +n)) {
  const p = photo(s), t = truth(s), f = s.tell ? Math.exp(t.q[0]) : 0, t0 = performance.now(), o = answer('read', { ...p, f }), ms = performance.now() - t0; if (!o.q) { R.push({ i: s.i, e: { raw: 9, shape: 9, px: 1 }, ms, sure: 0, more: 9 }); continue; }
  const e = errors(o.q, t), more = Math.min(e.shape, ...o.more.map(q => errors(q, t).shape)); R.push({ i: s.i, e, ms, sure: o.sure, more }); T = T ? T.map((v, i) => v + o.time[i]) : o.time.slice();
  if (show !== 'quiet') console.log(String(s.i).padStart(3), s.tell ? 'lens' : '    ', 'raw', (e.raw * 100).toFixed(1).padStart(6), 'shape', (e.shape * 100).toFixed(1).padStart(6), 'corners', (e.px * 100).toFixed(1).padStart(5), 'sure', o.sure.toFixed(2), 'best with the others', (more * 100).toFixed(1), Math.round(ms) + ' ms');
  if (show === 'show') { draw(p, t.q, [40, 220, 90], 2); draw(p, o.q, [255, 40, 200], 1); pics.push(p); }
}
if (pics.length) for (let i = 0; i < pics.length; i += 30) sheet(path.join(SHOTS, `auto-${set}-${i / 30}.jpg`), pics.slice(i, i + 30), 6, 320, 320);
const share = f => (R.filter(f).length / R.length * 100).toFixed(0) + ' %'; console.log(set, R.length, 'photos. shape within 5 %:', share(r => r.e.shape < 0.05), '10 %:', share(r => r.e.shape < 0.1), '| with the true height of the eye 5 %:', share(r => r.e.raw < 0.05), '10 %:', share(r => r.e.raw < 0.1), '| one of the up to five proposals within 7 %:', share(r => r.more < 0.07), '| ms', T.map(v => Math.round(v / R.length)).join(' '), 'all', Math.round(R.reduce((s, r) => s + r.ms, 0) / R.length));
for (const [a, b] of [[0, 0.3], [0.3, 0.5], [0.5, 0.7], [0.7, 0.85], [0.85, 0.95], [0.95, 1.01]]) { const L = R.filter(r => r.sure >= a && r.sure < b); if (L.length) console.log('  it says', a, 'to', b, ':', L.length, 'photos, right within 7 %:', (L.filter(r => r.e.shape < 0.07).length / L.length * 100).toFixed(0) + ' %'); }

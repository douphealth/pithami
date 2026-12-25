/* Every piece: exactly its size, closed, turned outwards, small enough for one phone index. Run with node. */
import { furniture, KNOWN } from '../site/js/three/shapes.js'; import { KINDS, upOf } from '../site/js/catalog.js';
export const SIZE = { sofa: [228, 95, 80], corner: [260, 170, 80], armchair: [85, 85, 80], pouf: [48, 48, 42], coffee: [105, 50, 38], tv: [160, 40, 48], bookcase: [280, 32, 270], sideboard: [160, 45, 78], console: [110, 32, 80], dining: [120, 80, 75], round: [110, 110, 75], bench: [130, 38, 45], bed: [170, 210, 105], single: [90, 205, 95], crib: [66, 124, 90], night: [40, 40, 52], wardrobe: [120, 60, 220], dresser: [75, 45, 85], mirror: [60, 30, 170], desk: [120, 80, 74], piano: [150, 60, 115], counter: [120, 62, 90], sink: [120, 62, 90], hob: [60, 62, 90], fridge: [60, 66, 185], island: [140, 80, 90], washer: [60, 60, 85], lamp: [38, 38, 155], plant: [45, 45, 140], rug: [230, 160, 1], shoes: [90, 28, 105], coat: [70, 30, 180], wc: [38, 66, 80], basin: [70, 48, 85], bath: [170, 75, 58], shower: [90, 80, 200], chair: [45, 45, 82], other: [80, 60, 80], shelf: [60, 40, 90] };
for (const k in KINDS) if (!SIZE[k]) SIZE[k] = ['w', 'd', 'h'].map(q => KINDS[k][q][2]); // the newer kinds at their usual size
export function shells(m) { // welds equal points, then looks at every edge and at the volume of every separate shell
  const id = new Map(), w = new Int32Array(m.p.length / 3), par = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let k = 0; k < w.length; k++) { const key = [0, 1, 2].map(i => Math.round(m.p[3 * k + i] * 200)).join(); if (!id.has(key)) { id.set(key, id.size); par.push(par.length); } w[k] = id.get(key); }
  const edge = new Map(); let bad = 0; const vol = new Map(), P = k => [m.p[3 * k], m.p[3 * k + 1], m.p[3 * k + 2]];
  for (let i = 0; i < m.i.length; i += 3) { const t = [m.i[i], m.i[i + 1], m.i[i + 2]], q = t.map(k => w[k]); if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; for (let e = 0; e < 3; e++) { const a = q[e], b = q[(e + 1) % 3], k = a < b ? a + '_' + b : b + '_' + a; edge.set(k, (edge.get(k) || 0) + (a < b ? 1 : -1)); const x = find(a), y = find(b); if (x !== y) par[x] = y; } }
  for (const v of edge.values()) if (v) bad++;
  for (let i = 0; i < m.i.length; i += 3) { const [a, b, c] = [P(m.i[i]), P(m.i[i + 1]), P(m.i[i + 2])], r = find(w[m.i[i]]); vol.set(r, (vol.get(r) || 0) + (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6); }
  return { open: bad, edges: edge.size, shells: vol.size, inward: [...vol.values()].filter(v => v < 0).length };
}
export function size(m) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < m.p.length; k++) { lo[k % 3] = Math.min(lo[k % 3], m.p[k]); hi[k % 3] = Math.max(hi[k % 3], m.p[k]); } return { lo, hi, s: hi.map((v, i) => v - lo[i]) }; }
if (process.argv[1].endsWith('extras-shapes.mjs')) {
  let fail = 0, worst = 0, most = 0;
  for (const kind of KNOWN) for (const k of [1, 0.75, 1.3]) for (const bare of [true, false]) {
    const [w, d, h] = SIZE[kind].map((v, i) => (kind === 'rug' && i === 2 ? 1 : Math.round(v * k))), m = furniture({ kind, w, d, h, seats: 4 }, bare), q = shells(m), z = size(m), err = bare ? Math.max(Math.abs(z.s[0] - w), Math.abs(z.s[1] - h), Math.abs(z.s[2] - d), Math.abs(z.lo[1] - upOf({ kind }))) : 0; worst = Math.max(worst, err); most = Math.max(most, m.verts);
    const flat = m.n.some(v => !Number.isFinite(v)), bad = q.open || q.inward || err > 0.01 || m.verts > 65000 || flat; if (bad) { fail++; console.log('BAD', kind, k, bare ? 'bare' : 'full', JSON.stringify(q), 'size off', err.toFixed(3), m.verts, flat ? 'NaN' : ''); } else if (k === 1 && !bare) console.log(kind.padEnd(10), String(m.count / 3).padStart(6), 'triangles', String(m.verts).padStart(6), 'points', q.shells, 'shells');
  }
  console.log(fail ? fail + ' FAILED' : 'all ' + KNOWN.length + ' kinds closed, outward, exact', '| worst size error', worst.toFixed(5), 'cm | most points', most); process.exit(fail ? 1 : 0);
}

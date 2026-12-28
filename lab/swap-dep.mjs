// other distances in the place of the net's: truth = the depth camera itself, scaled = the net with the one right number for the whole photo, x:<ext> = cache9/<id>.<ext>
import fs from 'node:fs'; const med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
export function swap(T, how) {
  if (how === 'net' || !T.z) return {}; const { dep, dw, dh } = T.P;
  if (how.startsWith('x:')) { const [, ext, mult] = how.split(':'), f = new URL('../cache9/' + T.id + '.' + ext, import.meta.url); if (!fs.existsSync(f)) return null; const b = fs.readFileSync(f), [w, h] = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 8)), d = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + b.length)); return { dep: mult ? d.map(v => v * +mult) : d, dw: w, dh: h }; }
  const o = new Float32Array(dw * dh), R = [], hole = []; for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) { const i = y * dw + x, z = T.z((x + 0.5) / dw, (y + 0.5) / dh); if (z > 30 && z < 1200) { o[i] = z / 100; R.push(z / 100 / dep[i]); } else hole.push(i); }
  const k = med(R); if (how === 'scaled') return { dep: dep.map(v => v * k) };
  // holes of the depth camera: the net's own shape, bent to the true values around it
  const S = 12, G = new Map(); for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) { const i = y * dw + x; if (o[i]) { const g = (y / S | 0) * 1000 + (x / S | 0), a = G.get(g) || [0, 0]; a[0] += Math.log(o[i] / dep[i]); a[1]++; G.set(g, a); } }
  for (const i of hole) { const x = i % dw / S | 0, y = (i / dw | 0) / S | 0; let s = 0, n = 0; for (let r = 0; r < 8 && !n; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const g = G.get((y + b) * 1000 + x + a); if (g) { s += g[0]; n += g[1]; } } o[i] = dep[i] * (n ? Math.exp(s / n) : k); }
  return { dep: o };
}

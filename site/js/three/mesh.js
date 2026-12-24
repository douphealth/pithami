/* Builds closed shapes. Local space: x right, y up, z to the front. Every corner carries a slot number (what it is made of);
   colours live in the slots, so another palette needs no new shapes.
   Every shape made here is closed and turned outwards: the same shapes go into the iPhone file, which needs that. */
export const S = Object.fromEntries(['wall', 'accent', 'floor', 'trim', 'fabric', 'fabric2', 'cushA', 'cushB', 'wood', 'woodV', 'wood2', 'metal', 'white', 'screen', 'glass', 'leaf', 'pot', 'curtain', 'rug', 'book1', 'book2', 'book3', 'shade', 'art', 'door', 'cut', 'dark', 'ceramic', 'steel', 'linen', 'stone', 'ceil'].map((k, i) => [k, i]));
const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-5;

export class Mesh {
  constructor() { this.p = []; this.n = []; this.s = []; this.i = []; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.loose = []; this.more = false; }
  /* build f moved (and turned) inside this shape */
  at(x, y, z, f, t = {}) { const keep = this.m; this.move(x, y, z); if (t.y) this.turn(1, t.y); if (t.x) this.turn(0, t.x); if (t.z) this.turn(2, t.z); f(); this.m = keep; return this; }
  move(x, y, z) { const m = this.m.slice(); for (let i = 0; i < 3; i++) m[9 + i] += m[i] * x + m[3 + i] * y + m[6 + i] * z; this.m = m; }
  turn(ax, d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = ax === 0 ? [1, 0, 0, 0, c, s, 0, -s, c] : ax === 1 ? [c, 0, -s, 0, 1, 0, s, 0, c] : [c, s, 0, -s, c, 0, 0, 0, 1], m = this.m, o = []; for (let q = 0; q < 3; q++) for (let r = 0; r < 3; r++) o[q * 3 + r] = m[r] * k[q * 3] + m[3 + r] * k[q * 3 + 1] + m[6 + r] * k[q * 3 + 2]; this.m = o.concat(m.slice(9)); }
  /* things that stand on it or around it: they do not count for its size */
  extra(f) { const k = this.more; this.more = true; f(); this.more = k; return this; }
  v(p, n, s) { const m = this.m, k = this.s.length; for (let i = 0; i < 3; i++) this.p.push(m[i] * p[0] + m[3 + i] * p[1] + m[6 + i] * p[2] + m[9 + i]); for (let i = 0; i < 3; i++) this.n.push(m[i] * n[0] + m[3 + i] * n[1] + m[6 + i] * n[2]); this.s.push(s); this.loose.push(this.more ? 1 : 0); return k; }
  tri(a, b, c) { const g = k => [this.p[3 * k], this.p[3 * k + 1], this.p[3 * k + 2]], A = g(a), B = g(b), C = g(c); if (!same(A, B) && !same(B, C) && !same(A, C)) this.i.push(a, b, c); }
  quad(a, b, c, d, n, s) { const N = Array.isArray(n[0]) ? n : [n, n, n, n], k = [a, b, c, d].map((p, i) => this.v(p, N[i], s)); this.tri(k[0], k[1], k[2]); this.tri(k[0], k[2], k[3]); }
  /* rows of [point, normal] joined to a skin */
  skin(R, s) { const K = R.map(r => r.map(q => this.v(q[0], q[1], s))); for (let i = 0; i + 1 < K.length; i++) for (let j = 0; j + 1 < K[i].length; j++) { this.tri(K[i][j], K[i + 1][j], K[i + 1][j + 1]); this.tri(K[i][j], K[i + 1][j + 1], K[i][j + 1]); } }
  /* rounded box standing on y. o: r = radius, seg = steps, puff = how much each side swells [x, y, z] */
  box(x, y, z, w, h, d, s, o = {}) {
    const H = [w / 2, h / 2, d / 2], r = Math.min(o.r === undefined ? 0.5 : o.r, ...H), seg = r < 0.05 ? 0 : o.seg || (r > 3 ? 3 : r > 1.2 ? 2 : 1), f = o.puff, C = [x, y + h / 2, z];
    const grid = a => { if (!seg) return [-H[a], H[a]]; const g = [], m = f ? 4 : 1, t = i => Math.tan(i / seg * Math.PI / 4); for (let i = seg; i >= 0; i--) g.push(-H[a] + r - r * t(i)); for (let i = 1; i < m; i++) g.push((H[a] - r) * (2 * i / m - 1)); for (let i = 0; i <= seg; i++) g.push(H[a] - r + r * t(i)); return g; };
    const G = [grid(0), grid(1), grid(2)];
    const pt = (q, face) => {
      if (!seg) return [q.map((v, i) => v + C[i]), face];
      const c = q.map((v, i) => Math.max(r - H[i], Math.min(H[i] - r, v))), e = q.map((v, i) => v - c[i]), l = Math.hypot(...e) || 1, n = e.map(v => v / l), p = c.map((v, i) => v + n[i] * r);
      if (f) {
        const u = q.map((v, i) => 1 - (v / H[i]) ** 2), B = [f[0] * u[1] * u[2], f[1] * u[0] * u[2], f[2] * u[0] * u[1]], g = (i, a, b) => 2 * q[i] / H[i] / H[i] * (f[a] * n[a] * u[b] + f[b] * n[b] * u[a]);
        for (let i = 0; i < 3; i++) p[i] += n[i] * B[i]; const t = [g(0, 1, 2), g(1, 0, 2), g(2, 0, 1)]; for (let i = 0; i < 3; i++) n[i] += t[i]; const k = Math.hypot(...n); for (let i = 0; i < 3; i++) n[i] /= k;
      }
      return [p.map((v, i) => v + C[i]), n];
    };
    for (const [a, b, c, g] of [[0, 1, 2, 1], [1, 0, 2, -1], [1, 2, 0, 1], [2, 1, 0, -1], [2, 0, 1, 1], [0, 2, 1, -1]]) this.skin(G[a].map(u => G[b].map(v => { const q = [0, 0, 0], n = [0, 0, 0]; q[a] = u; q[b] = v; q[c] = g * H[c]; n[c] = g; return pt(q, n); })), s);
    return this;
  }
  /* turned shape. Profile [[radius, height], ...] from the bottom outside to the top; one that does not start and end on the axis closes into a ring */
  lathe(x, y, z, pr, s, seg = 18) {
    const on = pr[0][0] < 1e-6 && pr[pr.length - 1][0] < 1e-6, P = on ? pr : pr.concat([pr[0]]), N = P.length, nr = [];
    for (let i = 0; i < N - 1; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1; nr.push([dy / l, -dx / l]); }
    const vn = (i, k) => { const a = nr[i ? i - 1 : on ? 0 : N - 2], b = nr[i < N - 1 ? i : on ? N - 2 : 0]; if (a[0] * b[0] + a[1] * b[1] < 0.6) return nr[k]; const q = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l]; };
    const cs = Array.from({ length: seg + 1 }, (_, j) => { const a = (j % seg) / seg * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
    for (let i = 0; i < N - 1; i++) { const n0 = vn(i, i), n1 = vn(i + 1, i), row = (p, n) => cs.map(([c, q]) => [[x + p[0] * c, y + p[1], z + p[0] * q], [n[0] * c, n[1], n[0] * q]]); this.skin([row(P[i], n0), row(P[i + 1], n1)], s); }
    return this;
  }
  cyl(x, y, z, r, h, s, r2 = r, seg = 16) { const e = Math.min(0.4, r / 3, h / 4); return this.lathe(x, y, z, [[0, 0], [r - e, 0], [r, e], [r2, h - e], [r2 - e, h], [0, h]], s, seg); }
  /* round bar along points, closed at both ends; r one radius or one for each point */
  tube(P, r, s, seg = 7) {
    let px = null; const R = [], T = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = b.map((v, k) => (v - a[k]) / l); let u = px || (Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = u.map((v, k) => v - d * t[k]); const m = Math.hypot(...u) || 1; u = u.map(v => v / m); px = u; T.push(t);
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], q = Array.isArray(r) ? r[i] : r;
      R.push(Array.from({ length: seg + 1 }, (_, j) => { const g = (j % seg) / seg * Math.PI * 2, n = u.map((v, k) => v * Math.cos(g) + w[k] * Math.sin(g)); return [P[i].map((v, k) => v + n[k] * q), n]; }));
    }
    const K = R.map(row => row.map(q => this.v(q[0], q[1], s))); for (let i = 0; i + 1 < K.length; i++) for (let j = 0; j < seg; j++) { this.tri(K[i][j], K[i][j + 1], K[i + 1][j + 1]); this.tri(K[i][j], K[i + 1][j + 1], K[i + 1][j]); }
    for (const [i, g] of [[0, -1], [P.length - 1, 1]]) { const n = T[i].map(v => v * g), c = this.v(P[i], n, s), k = R[i].map(q => this.v(q[0], n, s)); for (let j = 0; j < seg; j++) g > 0 ? this.tri(c, k[j], k[j + 1]) : this.tri(c, k[j + 1], k[j]); }
    return this;
  }
  /* one leaf along +z, bending down, thin but closed */
  leaf(l, w, bend, s) {
    const n = 5, th = 0.35, at = (t, u, low) => { const k = Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.75))) * w / 2, e = t < 1e-6 || t > 1 - 1e-6; return [e ? 0 : u * k, -bend * t * t * l + (e ? 0 : Math.abs(u) * k * 0.25 - (low && !u ? th : 0)), t * l * (1 - bend * 0.25 * t)]; };
    for (const low of [0, 1]) for (const u of [-1, 0]) {
      const R = [], g = low ? -1 : 1; for (let i = 0; i <= n; i++) { const t = i / n, a = at(t, u, low), b = at(t, u + 1, low), e = 2 * bend * t; let nn = [-(u + 0.5) * 0.9, 1, e]; const L = Math.hypot(...nn); nn = nn.map(v => v / L * g); R.push(low ? [[b, nn], [a, nn]] : [[a, nn], [b, nn]]); }
      const K = R.map(r => r.map(q => this.v(q[0], q[1], s))); for (let i = 0; i < n; i++) { this.tri(K[i][0], K[i + 1][0], K[i + 1][1]); this.tri(K[i][0], K[i + 1][1], K[i][1]); }
    }
    return this;
  }
  /* brings the piece to exactly w × h × d: back at -d/2, standing on 0. Extras move along. */
  fit(w, h, d) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], p = this.p, n = this.n, N = this.s.length, L = this.loose; for (let k = 0; k < N; k++) if (!L[k]) for (let i = 0; i < 3; i++) { const v = p[3 * k + i]; if (v < lo[i]) lo[i] = v; if (v > hi[i]) hi[i] = v; }
    const to = [w, h, d], q = to.map((v, i) => v / (hi[i] - lo[i] || 1)), o = [-w / 2, 0, -d / 2];
    for (let k = 0; k < N; k++) { let l = 0; for (let i = 0; i < 3; i++) { p[3 * k + i] = (p[3 * k + i] - lo[i]) * q[i] + o[i]; n[3 * k + i] /= q[i]; l += n[3 * k + i] ** 2; } l = Math.sqrt(l) || 1; for (let i = 0; i < 3; i++) n[3 * k + i] /= l; }
    this.grew = q; return this;
  }
  done() { return { p: new Float32Array(this.p), n: new Float32Array(this.n), s: new Uint8Array(this.s), i: new Uint16Array(this.i), count: this.i.length, verts: this.s.length }; }
}

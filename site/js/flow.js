/* The marking walk, shared by AR and by "turn on the spot": corners, height, doors and windows, things.
   Fed only with rays (origin and direction in metres, y up, floor at 0), so it can be tested with a made-up room. */
import { signedArea, dist, clamp, walls, RAD } from './geom.js';
import { rayFloor, rayPost, rayWall, squareUp } from './measure.js';
import { KINDS, make, newId } from './catalog.js';

export class Flow {
  constructor(o = {}) { this.src = o.src || 'ar'; this.pitchErr = o.pitchErr || 0; this.stage = 'corners'; this.raw = []; this.err = []; this.h = 0; this.eh = 0; this.ceiling = false; this.openings = []; this.items = []; this.kind = null; this.first = null; this.square = true; this.log = []; }
  spot(ray) { // where the ray meets floor or ceiling
    if (this.ceiling && this.h) { const t = (this.h - ray.o[1]) / ray.d[1]; return t > 0.1 && t < 15 ? [ray.o[0] + ray.d[0] * t, ray.o[2] + ray.d[2] * t] : null; } if (ray.floor) return [ray.floor[0], ray.floor[2]]; const p = rayFloor(ray.o, ray.d, 0); return p ? [p[0], p[2]] : null;
  }
  spotErr(ray, p) { const D = Math.hypot(p[0] - ray.o[0], p[1] - ray.o[2]); if (this.src === 'turn') { const A = Math.abs(this.ceiling ? this.h - ray.o[1] : ray.o[1]); return Math.hypot(0.5 * RAD * (A * A + D * D) / Math.max(0.3, A), 0.7 * RAD * D); } return 0.012 + 0.006 * D; }
  /* what a tap would do now, for the live read-out */
  aim(ray) {
    if (!ray) return null; if (this.stage === 'corners' || this.stage === 'things') { const p = this.spot(ray); if (!p) return null; if (this.stage === 'things') { const m = this.marks || []; return { p, len: m.length ? dist(m[m.length - 1], p) * 100 : 0 }; } const n = this.raw.length, l = n ? dist(this.raw[n - 1], p) * 100 : 0, close = n > 2 && dist(this.raw[0], p) < 0.28; return { p, len: l, err: this.spotErr(ray, p) * 200, close, angle: n > 1 ? corner(this.raw[n - 2], this.raw[n - 1], p) : null }; }
    if (this.stage === 'height') { const c = this.raw[this.raw.length - 1] || this.raw[0], r = rayPost(ray.o, ray.d, [c[0], 0, c[1]]); return r && r.y > 0.1 && r.y < 6 ? { h: r.y * 100, miss: r.miss, D: Math.hypot(c[0] - ray.o[0], c[1] - ray.o[2]) } : null; }
    if (this.stage === 'openings') { const w = this.first ? this.first.wall : this.onWall(ray); if (w === null || w === undefined) return null; const q = this.hit(ray, w); return q ? { wall: w, ...q, w: this.first ? Math.abs(q.at - this.first.at) * 100 : 0, t: this.first ? Math.abs(q.y - this.first.y) * 100 : 0 } : null; } return null;
  }
  hit(ray, i) { const a = this.raw[i], b = this.raw[(i + 1) % this.raw.length]; return rayWall(ray.o, ray.d, [a[0], 0, a[1]], [b[0], 0, b[1]]); }
  onWall(ray) { let best = null, k = 1e9; for (let i = 0; i < this.raw.length; i++) { const q = this.hit(ray, i); if (q && q.at > -0.1 && q.at < q.len + 0.1 && q.y > -0.4 && q.k < k) { k = q.k; best = i; } } return best; }
  /* a tap. returns what happened */
  mark(ray) {
    const a = this.aim(ray); if (!a) return null;
    if (this.stage === 'corners') { if (a.close) { this.closeUp(); return 'closed'; } if (this.raw.length && a.len < 8) return null; this.raw.push(a.p); this.err.push(a.err / 200); return this.raw.length === 1 && !this.h ? 'first' : 'corner'; }
    if (this.stage === 'height') { this.h = a.h / 100; this.eh = this.src === 'turn' ? 0.6 * RAD * (a.D * a.D + 1.5) / Math.max(0.5, a.D) * 200 + 1 : 2; this.stage = this.after || 'corners'; return 'height'; }
    if (this.stage === 'openings') { if (!this.first) { this.first = { wall: a.wall, at: a.at, y: a.y }; return 'half'; } const f = this.first, len = a.len, w = Math.abs(a.at - f.at), y0 = Math.max(0, Math.min(a.y, f.y)), h = Math.abs(a.y - f.y); this.first = null; if (w < 0.2 || h < 0.2) return null; const k = this.kind || 'door', low = k !== 'window'; this.openings.push({ id: newId('o'), kind: k, wall: f.wall, at: clamp(Math.min(a.at, f.at) / len, 0, 1), w: w * 100, sill: low ? 0 : y0 * 100, h: (low ? y0 + h : h) * 100 }); return 'opening'; }
    if (this.stage === 'things') { const m = this.marks = (this.marks || []).concat([a.p]); if (m.length < 3) return 'half'; const [p, q, r] = m, w = dist(p, q), x = [(q[0] - p[0]) / w, (q[1] - p[1]) / w], n = [-x[1], x[0]], d = (r[0] - p[0]) * n[0] + (r[1] - p[1]) * n[1], s = d < 0 ? -1 : 1, D = Math.abs(d); this.marks = []; if (w < 0.1 || D < 0.05) return null; this.items.push({ kind: this.kind, c: [(p[0] + q[0]) / 2 + n[0] * d / 2, (p[1] + q[1]) / 2 + n[1] * d / 2], w: w * 100, d: D * 100, x: s < 0 ? [-x[0], -x[1]] : x }); return 'thing'; }
    return null;
  }
  undo() { if (this.first) { this.first = null; return; } if (this.marks && this.marks.length) { this.marks.pop(); return; } if (this.stage === 'things' && this.items.length) this.items.pop(); else if (this.stage === 'openings' && this.openings.length) this.openings.pop(); else if (this.stage === 'openings') this.stage = 'corners'; else if (this.stage === 'corners') { this.raw.pop(); this.err.pop(); } else if (this.stage === 'height') this.stage = 'corners'; }
  closeUp() { if (this.raw.length < 3) return false; if (signedArea(this.raw) < 0) { this.raw.reverse(); this.err.reverse(); } this.stage = this.h ? 'openings' : 'height'; this.after = 'openings'; return true; }
  /* everything in centimetres, tidy and ready for the plan */
  room(type = 'living') {
    const R = this.raw.map(p => [p[0] * 100, p[1] * 100]), n = R.length, q = squareUp(R, this.square ? 12 : 0), x0 = Math.min(...q.poly.map(p => p[0])), y0 = Math.min(...q.poly.map(p => p[1])); let P = q.poly.map(p => [Math.round((p[0] - x0) * 10) / 10, Math.round((p[1] - y0) * 10) / 10]), k = 0; P.forEach((p, i) => { if (p[0] + p[1] < P[k][0] + P[k][1] - 0.5) k = i; }); P = P.slice(k).concat(P.slice(0, k)); const ws = walls(P), c = Math.cos(-q.turn), s = Math.sin(-q.turn), W = i => (i - k + n) % n, base = this.src === 'turn' ? 'turn' : 'ar';
    const walk = ws.map((w, i) => ({ e: Math.max(1, Math.hypot(this.err[(i + k) % n], this.err[(i + k + 1) % n]) * 200), src: base })), openings = this.openings.map(o => { const i = W(o.wall), L = ws[i].len, w = Math.min(o.w, L - 2); return { id: o.id, kind: o.kind, wall: i, at: Math.round(clamp(o.at * L, 0, L - w)), w: Math.round(w), h: Math.round(o.h), sill: Math.round(o.sill), hinge: 'a', swing: o.kind === 'door' ? 'in' : o.kind === 'balcony' ? 'slide' : 'in' }; });
    const items = this.items.map(o => { const X = o.c[0] * 100, Y = o.c[1] * 100, r = Math.atan2(o.x[1], o.x[0]) - q.turn, K = KINDS[o.kind], deg = r / RAD, sq = Math.round(deg / 90) * 90; return make(o.kind, { x: X * c - Y * s - x0, y: X * s + Y * c - y0, r: ((Math.abs(deg - sq) < 12 ? sq : Math.round(deg)) % 360 + 360) % 360, w: Math.round(clamp(o.w, K.w[0], K.w[1])), d: Math.round(clamp(o.d, K.d[0], K.d[1])) }); });
    return { type, poly: P, h: Math.round((this.h || 2.7) * 100), eh: this.h ? this.eh : 15, conf: walk, openings, fixed: [], items, moved: q.moved, square: q.square };
  }
}
function corner(a, b, c) { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], l = Math.hypot(...u) * Math.hypot(...v); return l ? Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / l, -1, 1)) / RAD : null; }

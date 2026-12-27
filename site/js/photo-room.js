// The photo under the finger, with everything that was measured drawn on it (photo-marks.js). Touch a thing: only that one, with all its sizes, and its box can be pulled.
// In the mode "lines" two touches give a length; a magnifier shows what lies under the finger and the point goes gently to a corner or an edge (photo-edge.js).
//   const R = new PhotoRoom(host, pic, get, on);  R.ask() draws again, R.stop() ends it
//   get() → { v, G, M, room, sel, lines, mode: 'look' | 'lines', first, word, num, long, unsure, keepOut }   v, G, M as in photo-marks.js; first: the first point of a new length
//   on: { pick(ref | null), point([u, v, place?]), move(line, 'a' | 'b', point, phase), box(id, { x, y, w, d, h, up }, phase), zoom(yes), say(text) }   phase: 'start', 'move', 'end'
import { Board, knob } from './trace.js';
import { ray, to, ahead, deep } from './view.js';
import { cs, clamp } from './geom.js';
import { upOf } from './catalog.js';
import { paint, ruler, where, lies } from './photo-marks.js';
import { edges } from './photo-edge.js';

const SIDES = [[0, -1, 'd'], [1, 0, 'w'], [0, 1, 'd'], [-1, 0, 'w']]; // back, right, front, left of a thing that looks down the plan

export class PhotoRoom {
  constructor(host, pic, get, on) {
    this.pic = pic; this.get = get; this.on = on; this.tags = []; this.edge = null; this.cur = null; this.turn = 0; const cv = this.cv = document.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); host.append(cv);
    this.B = new Board(cv, { hit: (x, y, r) => this.hit(x, y, r), drag: (h, x, y, first) => this.drag(h, x, y, first), drop: (h, moved, stop) => this.drop(h, moved, stop), tap: (x, y, h) => this.tap(x, y, h), paint: (c, V, big) => { if (this.B) this.paint(c, V, big); }, zoom: yes => on.zoom && on.zoom(yes) });
    this.B.pad = [0, 0, 0, 0]; this.B.show(pic, pic.width, pic.height); this.B.fit(); cv.addEventListener('keydown', e => this.key(e)); cv.addEventListener('blur', () => { this.cur = null; this.ask(); });
  }
  ask() { if (this.B) this.B.ask(); }
  stop() { if (!this.B) return; this.B.stop(); this.cv.remove(); this.B = null; }
  whole() { this.B.whole(); }
  uv(x, y) { return [clamp(x / this.pic.width, 0, 1), clamp(y / this.pic.height, 0, 1)]; }
  xy(p) { return [p[0] * this.pic.width, p[1] * this.pic.height]; }

  /* ---------- the box of the chosen thing: what can be pulled ---------- */
  item() { const S = this.get(); return S.sel && S.sel.t === 'item' && S.mode !== 'lines' ? S.G.items.find(i => i.id === S.sel.id) : null; }
  /** where the ray through a dot meets the plane a thing is moved in: the floor under it, or for what hangs the wall it hangs on */
  meet(it, x, y) {
    const { v } = this.get(), D = ray(v, ...this.uv(x, y)), z0 = upOf(it), hangs = z0 > 20; if (!hangs) { const s = (z0 - v.p[2]) / D[2]; return s > 5 && s < 2500 ? [v.p[0] + D[0] * s, v.p[1] + D[1] * s, z0] : null; }
    const [c, s] = cs(it.r), n = [-s, c], d = D[0] * n[0] + D[1] * n[1], q = ((it.x - v.p[0]) * n[0] + (it.y - v.p[1]) * n[1]) / d; return q > 5 && q < 2500 ? [v.p[0] + D[0] * q, v.p[1] + D[1] * q, v.p[2] + D[2] * q] : null;
  }
  hands() {
    const it = this.item(), { v } = this.get(); if (!it) return []; const [c, s] = cs(it.r), z0 = upOf(it), hangs = z0 > 20, out = [], put = (k, P, more) => { const p = to(v, ...P); if (p && p[0] > 0.012 && p[0] < 0.988 && p[1] > 0.012 && p[1] < 0.988) { const [x, y] = this.xy(p); out.push({ k, x, y, loupe: false, ...more }); } };
    SIDES.forEach(([lx, ly, what], i) => { if (hangs && what === 'd') return; const n = [lx * c - ly * s, lx * s + ly * c], half = it[what] / 2, F = [it.x + n[0] * half, it.y + n[1] * half]; if (!hangs && (v.p[0] - F[0]) * n[0] + (v.p[1] - F[1]) * n[1] <= 0) return; put('side', [...F, hangs ? z0 + it.h / 2 : z0], { n, what, i }); });
    if (!lies(it)) put('h', [it.x, it.y, z0 + it.h]); return out;
  }
  hit(x, y, r) {
    const S = this.get(), near = L => { let b = null, m = r; for (const q of L) { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; b = q; } } return b; };
    if (S.mode === 'lines') { const L = []; for (const l of S.lines) for (const e of ['a', 'b']) { const [X, Y] = this.xy(l[e]); L.push({ k: 'end', id: l.id, e, x: X, y: Y }); } /* the chosen line first */ const own = S.sel && S.sel.t === 'line' ? L.filter(q => q.id === S.sel.id) : []; return near(own) || near(L) || { k: 'new', x, y }; }
    const it = this.item(); if (!it) return null; const h = near(this.hands()); if (h) return h; const q = S.M.things.find(t => t.id === it.id), P = this.meet(it, x, y); return q && P && where({ ...S.M, dims: [], things: [q], holes: [] }, this.B, ...this.B.px([x, y])) ? { k: 'move', x, y, loupe: false, P } : null;
  }
  drag(h, x, y, first) {
    const S = this.get(); if (S.mode === 'lines') { const p = this.snap(x, y); h.p = p.p; [h.x, h.y] = [p.x, p.y]; if (h.k === 'end') this.on.move(h.id, h.e, h.p, first ? 'start' : 'move'); return; }
    const it = this.item(); if (!it) return; if (first) { h.base = { ...it }; h.from = h.k === 'h' ? null : this.meet(it, h.x, h.y); } const b = h.base; h.x = x; h.y = y; let out = null;
    if (h.k === 'h') { const D = ray(S.v, ...this.uv(x, y)), l = D[0] ** 2 + D[1] ** 2, s = ((b.x - S.v.p[0]) * D[0] + (b.y - S.v.p[1]) * D[1]) / l; if (s > 0) out = { h: clamp(S.v.p[2] + D[2] * s - upOf(b), 5, S.G.h - upOf(b)) }; }
    else { const P = this.meet(b, x, y); if (!P || !h.from) return; if (h.k === 'side') { const old = b[h.what], more = (P[0] - h.from[0]) * h.n[0] + (P[1] - h.from[1]) * h.n[1], now = clamp(old + more, 8, 700); out = { [h.what]: now, x: b.x + h.n[0] * (now - old) / 2, y: b.y + h.n[1] * (now - old) / 2 }; } else { out = { x: b.x + P[0] - h.from[0], y: b.y + P[1] - h.from[1] }; if (upOf(b) > 20) out.up = clamp(upOf(b) + P[2] - h.from[2], 0, S.G.h - b.h); } }
    if (out) this.on.box(it.id, out, first ? 'start' : 'move');
  }
  drop(h, moved, stop) {
    const S = this.get(); if (S.mode === 'lines') { if (h.k === 'end') { if (moved) this.on.move(h.id, h.e, h.p || this.uv(h.x, h.y), 'end'); } else if (moved && !stop) this.on.point(h.p); this.near = null; return; } if (moved && h.base) this.on.box(this.item() ? this.item().id : null, null, 'end');
  }
  tap(x, y, h) {
    const S = this.get(); if (S.mode === 'lines') { if (h && h.k === 'end') this.on.pick({ t: 'line', id: h.id }); else this.on.point(this.snap(x, y).p); return; } if (h && h.k !== 'move') return;
    const ref = where(S.M, this.B, ...this.B.px([x, y]), S.sel && S.sel.t !== 'dim' ? [] : this.tags.filter(t => t.ref && t.ref.t !== 'size')); this.on.pick(ref && S.sel && ref.t === S.sel.t && ref.id === S.sel.id && ref.key === S.sel.key ? null : ref);
  }

  /* ---------- where a finger means ---------- */
  /** a corner of the room that is really seen; else a corner or an edge of the photo; else the finger's own place → { x, y, p: [u, v] or [u, v, [x, y, z]] } */
  snap(x, y) {
    const { v, G } = this.get(), r = (this.B.touch ? 11 : 8) / this.B.s; x = clamp(x, 0, this.pic.width); y = clamp(y, 0, this.pic.height); let best = null, m = r * 1.25;
    for (const c of G.poly) for (const z of [0, G.h]) { const p = to(v, ...c, z); if (!p || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) continue; const [X, Y] = this.xy(p), d = Math.hypot(X - x, Y - y); if (d < m && (!v.dep || deep(v, ...p)[0] > ahead(v, ...c, z) * 0.82)) { m = d; best = { x: X, y: Y, p: [...p, [...c, z]], on: 'room' }; } }
    if (!best) { if (!this.edge) this.edge = edges(this.pic); const q = this.edge.near(x, y, r); best = { x: q.x, y: q.y, p: this.uv(q.x, q.y), on: q.on }; } if (best.on && best.on !== 'edge' && this.near !== best.on + Math.round(best.x) && this.B.held && navigator.vibrate) try { navigator.vibrate(4); } catch { } this.near = best.on ? best.on + Math.round(best.x) : null; return best;
  }

  /* ---------- drawing ---------- */
  paint(c, V, big) {
    const S = this.get(), B = this.B, h = B.held, live = S.mode === 'lines' && h && B.moved && h.k === 'new' && S.first; if (!S.M) return; const u = 1;
    if (big > 1) { const at = p => V.px(this.xy(p)); for (const l of S.lines) ruler(c, at(l.a), at(l.b), u, { ca: true, cb: true, wide: 1.4 }); if (live) ruler(c, at(S.first), V.px([h.x, h.y]), u, { ca: true, cb: true, wide: 1.4 }); return; }
    const small = Math.min(V.W, V.H) < 300, max = V.W * V.H < 90000 ? 4 : V.W > 700 ? 10 : 6; this.tags = paint(c, S.M, V, { u, sel: S.sel, mode: S.mode, word: S.word, num: S.num, long: S.long, room: S.room, lines: S.lines, unsure: S.unsure, rough: S.rough, ask: S.ask, max: small ? 4 : max, view: [0, 0, V.W, V.H], keepOut: S.keepOut && S.keepOut() });
    if (S.mode === 'lines') { const on = S.sel && S.sel.t === 'line' && S.sel.id; for (const l of S.lines) for (const e of ['a', 'b']) { const p = V.px(this.xy(l[e])), hot = h && h.id === l.id && h.e === e; if (l.id === on) { if (!hot || !B.moved) knob(c, ...p, 9, hot); } else { c.beginPath(); c.arc(...p, 4.5, 0, 7); c.fillStyle = '#17332F'; c.fill(); } } if (S.first) { const p = V.px(this.xy(S.first)); if (live) ruler(c, p, V.px([h.x, h.y]), u, { wide: 3 }); knob(c, ...p, 9, true); } }
    else { const it = this.item(); if (it) for (const q of this.hands()) { const p = V.px([q.x, q.y]); knob(c, ...p, 10, h && h.k === q.k && h.i === q.i); } }
    if (this.cur && document.activeElement === this.cv) { const p = V.px(this.cur); c.save(); for (const [w, s] of [[4.5, '#17332F'], [2, '#FFCE1F']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(p[0] - 15, p[1]); c.lineTo(p[0] - 4, p[1]); c.moveTo(p[0] + 4, p[1]); c.lineTo(p[0] + 15, p[1]); c.moveTo(p[0], p[1] - 15); c.lineTo(p[0], p[1] - 4); c.moveTo(p[0], p[1] + 4); c.lineTo(p[0], p[1] + 15); c.stroke(); } c.restore(); }
  }

  /* ---------- keys: Enter chooses the next thing or sets a point, the arrows move ---------- */
  key(e) {
    const S = this.get(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], yes = e.key === 'Enter' || e.key === ' ', far = e.shiftKey ? 10 : 1; if (!d && !yes && e.key !== 'Escape') return; e.preventDefault();
    if (S.mode === 'lines') { if (!this.cur) this.cur = [this.pic.width / 2, this.pic.height / 2]; if (d) { this.cur = [clamp(this.cur[0] + d[0] * far * 3 / this.B.s, 0, this.pic.width), clamp(this.cur[1] + d[1] * far * 3 / this.B.s, 0, this.pic.height)]; this.ask(); } else if (yes) this.on.point(this.snap(...this.cur).p); else this.on.pick(null); return; }
    const L = [...S.M.dims.map(q => ({ t: 'dim', key: q.key, i: q.i })), ...S.M.things.map(q => ({ t: 'item', id: q.id })), ...S.M.holes.map(q => ({ t: 'open', id: q.id }))]; if (e.key === 'Escape') { this.on.pick(null); return; } if (yes) { this.on.pick(L[this.turn++ % L.length] || null); return; }
    const it = this.item(); if (!it) return; const { v } = S, R = [v.R[0], v.R[3]], F = [v.R[2], v.R[5]], l = Math.hypot(...R) || 1, m = Math.hypot(...F) || 1, s = far * 2; /* left and right as in the picture, up = away */ this.on.box(it.id, { x: it.x + (d[0] * R[0] / l - d[1] * F[0] / m) * s, y: it.y + (d[0] * R[1] / l - d[1] * F[1] / m) * s }, 'start'); this.on.box(it.id, null, 'end');
  }
}

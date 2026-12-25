/* Three small drawings one can hold: the sky of the whole year (hour across, month down, yellow where the sun reaches a piece),
   the compass around the plan, and the tape with the inches of a television. No question to the phone, only sums. */
import { h } from '../dom.js';
import { NUM } from '../draw.js';
import { walls, bounds, isWindow, onWall, clamp, RAD } from '../three/base.js';
import { sunNow, towards, patches } from '../three/sun.js';

const TAPE = '#FFCE1F', TICK = '#1B1A12', FROM = 4, TO = 23, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), dpr = () => Math.min(3, window.devicePixelRatio || 1);
const SKY = [[-18, [24, 34, 62]], [-7, [44, 58, 98]], [-2, [186, 116, 104]], [3, [244, 186, 128]], [12, [196, 220, 226]], [40, [146, 200, 226]], [70, [120, 188, 224]]];
const sky = alt => { let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++; return mix(SKY[i][1], SKY[i + 1][1], clamp((alt - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1)); };
function sun(c, x, y, r, up, ink) { c.save(); c.translate(x, y); if (up) { c.strokeStyle = ink; c.lineWidth = r * 0.2; c.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28); c.lineTo(Math.cos(a) * r * 1.62, Math.sin(a) * r * 1.62); c.stroke(); } } c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = up ? TAPE : '#E8E4D4'; c.fill(); c.lineWidth = r * 0.24; c.strokeStyle = ink; c.stroke(); c.restore(); }
export const drawSun = sun;

/* o: months (12 short names), label, hourLabel, monthLabel, say(hour, month) → text; on(hour, month, held) */
export class Sky {
  constructor(o) {
    this.o = o; this.hour = 12; this.month = 0; this.bars = []; this.where = 'mid'; this.cv = h('canvas', { cls: 'lo-sky', 'aria-hidden': 'true' }); const range = (id, label, min, max, step, get, put) => h('input', { cls: 'lo-key', id, type: 'range', min, max, step, value: get(), 'aria-label': label, on: { input: e => { put(+e.target.value); this.draw(); o.on(this.hour, this.month, false); }, focus: () => { this.ring = true; this.draw(); }, blur: () => { this.ring = false; this.draw(); } } });
    this.kh = range('lo-h', o.hourLabel, FROM, TO, 0.25, () => 12, v => { this.hour = v; }); this.km = range('lo-m', o.monthLabel, 0, 11, 1, () => 0, v => { this.month = v; }); this.el = h('div', { cls: 'lo-skyb' }, this.kh, this.km, this.cv);
    let id = null; const move = (e, held) => { const r = this.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; this.hour = clamp(Math.round((FROM + (x - this.L) / (r.width - this.L - this.R) * (TO - FROM)) * 4) / 4, FROM, TO); this.month = clamp(Math.floor((y - this.up) / this.row), 0, 11); this.keys(); this.draw(); o.on(this.hour, this.month, held); };
    this.cv.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; try { this.cv.setPointerCapture(id); } catch { } move(e, true); }); this.cv.addEventListener('pointermove', e => { if (e.pointerId === id) move(e, true); }); const end = e => { if (e.pointerId !== id) return; id = null; o.on(this.hour, this.month, false); }; this.cv.addEventListener('pointerup', end); this.cv.addEventListener('pointercancel', end);
  }
  keys() { this.kh.value = this.hour; this.km.value = this.month; const s = this.o.say(this.hour, this.month); this.kh.setAttribute('aria-valuetext', s); this.km.setAttribute('aria-valuetext', s); }
  set(p) { Object.assign(this, p); this.keys(); this.draw(); }
  draw() {
    const W = this.cv.clientWidth, H = this.cv.clientHeight, d = dpr(); if (!W || !H) return; if (this.cv.width !== Math.round(W * d) || this.cv.height !== Math.round(H * d)) { this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); } const c = this.cv.getContext('2d'), cs = getComputedStyle(this.cv), ink = cs.color, tape = 24; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    const L = this.L = 38, R = this.R = 10, up = this.up = 2, hh = H - tape - 4 - up, row = this.row = hh / 12, w = W - L - R, X = v => L + (v - FROM) / (TO - FROM) * w, Y = m => up + (m + 0.5) * row;
    /* the sky itself: a tiny picture, softly enlarged */
    if (this.for !== this.where) { this.for = this.where; const n = (TO - FROM) * 2 + 1, q = document.createElement('canvas'); q.width = n; q.height = 12; const g = q.getContext('2d'), I = g.createImageData(n, 12); for (let m = 0; m < 12; m++) for (let i = 0; i < n; i++) { const s = sky(sunNow(this.where, m, FROM + i / 2).alt), k = (m * n + i) * 4; I.data[k] = s[0]; I.data[k + 1] = s[1]; I.data[k + 2] = s[2]; I.data[k + 3] = 255; } g.putImageData(I, 0, 0); this.pic = q; }
    c.save(); c.beginPath(); if (c.roundRect) c.roundRect(L, up, w, hh, 6); else c.rect(L, up, w, hh); c.clip(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; const n = this.pic.width, cell = w / (n - 1); c.drawImage(this.pic, L - cell / 2, up, w + cell, hh);
    /* where the sun reaches the piece */
    this.bars.forEach((B, m) => { for (const [a, z] of B || []) { const x0 = X(a), x1 = Math.max(X(z), x0 + 4); c.fillStyle = TAPE; c.fillRect(x0, up + m * row, x1 - x0, row + 0.5); } }); this.bars.forEach((B, m) => { for (const [a, z] of B || []) { c.fillStyle = 'rgba(27,26,18,.55)'; for (let e = Math.ceil(a + 0.1); e < z; e++) c.fillRect(X(e) - 0.5, up + (m + 0.58) * row, 1, row * 0.42); } });
    c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(L, Y(this.month) - 0.75, w, 1.5); c.restore();
    /* months at the side */
    c.fillStyle = ink; c.textAlign = 'right'; c.textBaseline = 'middle'; for (let m = 0; m < 12; m++) { const on = m === this.month; if (!on && (m % 3 || Math.abs(m - this.month) * row < 13)) continue; c.globalAlpha = on ? 1 : 0.72; c.font = `${on ? 700 : 600} ${on ? 14 : 12.5}px ${NUM}`; c.fillText(this.o.months[m], L - 6, clamp(Y(m), up + 7, up + hh - 6)); } c.globalAlpha = 1;
    /* the hours on the tape */
    const y = H - tape; c.fillStyle = TAPE; c.fillRect(L - 6, y, w + 12, tape); c.fillStyle = '#8A9391'; c.fillRect(L - 8, y - 1, 3, tape + 2); c.fillStyle = TICK; c.textAlign = 'center'; for (let q = FROM; q <= TO; q += 0.5) { const x = X(q), l = q % 1 ? 4 : 7; c.fillRect(x - 0.6, y, 1.2, l); } c.font = `700 14px ${NUM}`; for (const q of [6, 9, 12, 15, 18, 21]) if (Math.abs(X(q) - X(this.hour)) > 24) c.fillText(q, X(q), y + 15);
    /* the sun that one holds */
    const x = X(this.hour), Yy = Y(this.month), alt = sunNow(this.where, this.month, this.hour).alt; c.strokeStyle = ink; c.fillStyle = TICK; const lab = this.o.clock(this.hour); c.font = `700 15px ${NUM}`; const lw = c.measureText(lab).width + 10; c.fillRect(clamp(x - lw / 2, L - 6, L + w + 6 - lw), y, lw, tape); c.fillStyle = TAPE; c.fillText(lab, clamp(x, L - 6 + lw / 2, L + w + 6 - lw / 2), y + 13); c.fillStyle = TICK; c.fillRect(x - 0.75, Yy, 1.5, y - Yy); if (this.ring) { c.beginPath(); c.arc(x, Yy, 23, 0, 7); c.lineWidth = 3; c.strokeStyle = ink; c.stroke(); } sun(c, x, Yy, 9.5, alt > -0.8, TICK);
  }
}

/* The plan in a compass. a: direction of "up the page"; turned with the 3D picture (yaw), so that both lie the same way. on(a, held) */
export class Compass {
  constructor(o) {
    this.o = o; this.a = 0; this.yaw = 0; this.sun = null; this.cv = h('canvas', { cls: 'lo-comp', role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': 359 }); let g = null; const ang = e => { const r = this.cv.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / RAD; };
    this.cv.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); g = { id: e.pointerId, p: ang(e), a: this.a || 0 }; try { this.cv.setPointerCapture(e.pointerId); } catch { } }); this.cv.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const q = ang(e), d = ((q - g.p + 540) % 360) - 180; if (!g.on && Math.abs(d) < 4) return; g.on = true; this.put(g.a - d, true); }); const end = e => { if (!g || e.pointerId !== g.id) return; const was = g.on; g = null; if (was) this.put(this.a, false); }; this.cv.addEventListener('pointerup', end); this.cv.addEventListener('pointercancel', end);
    this.cv.addEventListener('keydown', e => { const d = { ArrowLeft: 5, ArrowDown: 5, ArrowRight: -5, ArrowUp: -5 }[e.key]; if (!d) return; e.preventDefault(); this.put((this.a || 0) + d, false); });
  }
  put(a, held) { this.a = ((Math.round(a) % 360) + 360) % 360; this.draw(); this.o.on(this.a, held); }
  set(p) { Object.assign(this, p); this.draw(); }
  draw() {
    const S = this.cv.clientWidth, d = dpr(), room = this.room; if (!S || !room) return; if (this.cv.width !== Math.round(S * d)) this.cv.width = this.cv.height = Math.round(S * d); this.cv.setAttribute('aria-valuenow', this.a || 0); this.cv.setAttribute('aria-valuetext', this.o.say(this.a || 0)); const c = this.cv.getContext('2d'), cs = getComputedStyle(this.cv), ink = cs.color, bg = cs.getPropertyValue('--sheet').trim() || '#fff', r = S / 2; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, S, S); c.translate(r, r);
    c.beginPath(); c.arc(0, 0, r - 1.5, 0, 7); c.fillStyle = bg; c.fill(); c.lineWidth = 1.5; c.strokeStyle = ink; c.stroke(); const known = this.a !== null && this.a !== undefined, th = -(this.a || 0) * RAD + this.yaw; // where north lies on the round
    c.save(); c.rotate(th); c.fillStyle = ink; c.globalAlpha = known ? 1 : 0.4; for (let i = 0; i < 24; i++) { c.save(); c.rotate(i * Math.PI / 12); c.fillRect(-0.7, -r + 3, 1.4, i % 6 ? 4 : 8); c.restore(); } c.restore(); const at = (deg, q) => { const a = deg * RAD + this.yaw - (this.a || 0) * RAD; return [Math.sin(a) * q, -Math.cos(a) * q]; };
    /* the room, small, with its windows and the light that comes in */
    const b = bounds(room.poly), k = r * 1.02 / Math.hypot(b[2] - b[0], b[3] - b[1]), P = p => [(p[0] - (b[0] + b[2]) / 2) * k, (p[1] - (b[1] + b[3]) / 2) * k], path = L => { c.beginPath(); L.forEach((p, i) => { const q = P(p); c[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); c.closePath(); }; c.save(); c.rotate(this.yaw); path(room.poly); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
    if (known && this.sun && this.sun.alt > 1) { path(room.poly); c.save(); c.clip(); for (const [p, q] of patches(room, towards(this.sun, this.a))) { c.save(); path(p); c.clip(); path(q); c.fillStyle = TAPE; c.fill(); c.restore(); } c.restore(); }
    path(room.poly); c.lineWidth = 3.2; c.strokeStyle = ink; c.lineJoin = 'miter'; c.stroke(); const ws = walls(room.poly); for (const o of room.openings) { const w = ws[o.wall]; if (!w) continue; const p = P(onWall(w, o.at)), q = P(onWall(w, o.at + o.w)); c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.lineWidth = isWindow(o) ? 4.4 : 3.6; c.strokeStyle = isWindow(o) ? '#7FC4E2' : bg; c.stroke(); } c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.font = `700 15px ${NUM}`; const n = at(0, r - 17); if (known) c.fillText(this.o.north, n[0], n[1] + 1); if (known && this.sun) { const s = at(this.sun.az, r - 13); sun(c, s[0], s[1], 6.4, this.sun.alt > -0.8, TICK); }
  }
}
/* the inches that suit a distance, on a tape: from a to b the good part, and the one that stands there now */
export function inchTape(cv, a, b, now, word) {
  const W = cv.clientWidth, H = cv.clientHeight, d = dpr(); cv.width = Math.round(W * d); cv.height = Math.round(H * d); const c = cv.getContext('2d'), ink = getComputedStyle(cv).color, lo = 20, hi = Math.max(104, now + 6), X = v => 4 + (v - lo) / (hi - lo) * (W - 8), y = 22, th = 26; c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = TAPE; c.fillRect(0, y, W, th); c.fillStyle = '#8A9391'; c.fillRect(0, y - 1, 4, th + 2); c.globalAlpha = 0.9; c.fillStyle = '#5FD08A'; c.fillRect(X(a), y, X(b) - X(a), th); c.globalAlpha = 1;
  c.fillStyle = TICK; for (let v = lo + 1; v < hi; v++) c.fillRect(X(v) - 0.5, y, 1, v % 10 ? v % 5 ? 4 : 6 : 9); c.font = `700 14px ${NUM}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; for (const v of [32, 43, 55, 65, 75, 85, 98]) c.fillText(v, X(v), y + th - 4); c.fillStyle = ink; c.beginPath(); const x = X(now); c.moveTo(x, y - 1); c.lineTo(x - 6, y - 9); c.lineTo(x + 6, y - 9); c.fill(); c.font = `700 14px ${NUM}`; const w = c.measureText(word).width; c.textAlign = 'left'; c.fillText(word, x + 10 + w > W ? x - w - 10 : x + 10, y - 5);
}

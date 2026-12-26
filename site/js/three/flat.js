/* The room from straight above on a plain canvas. Used where 3D is missing or lost, and for the film on slow phones. */
import { mark } from '../units.js';
import { walls, onWall, bounds, chairs, kindOf, FLAT, RAD, clamp, FONT, TAPE, INK } from './base.js';
import { styleOf, floorOf, wallColour } from './style.js';
import { patches } from './sun.js';
import { lampsOf } from './light.js';

/* o: x, y, w, h = the place on the canvas; pose = Map id → { x, y, r, k }; hot = id; tapes = also the wall sizes; light = as for Painter.setLight: sun on the floor, evening with lamps */
export function drawFlat(c, room, o) {
  const b = bounds(room.poly), m = o.tapes === false ? 16 : 44, s = Math.min(o.w / (b[2] - b[0] + 2 * m), o.h / (b[3] - b[1] + 2 * m)), ox = o.x + (o.w - (b[2] - b[0]) * s) / 2 - b[0] * s, oy = o.y + (o.h - (b[3] - b[1]) * s) / 2 - b[1] * s, st = styleOf(room), fl = floorOf(room), ws = walls(room.poly);
  c.save(); c.translate(ox, oy); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'butt';
  const path = P => { c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); }, seg = (p, q, w, col) => { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  path(room.poly); c.lineWidth = 24; c.strokeStyle = '#2B2620'; c.stroke(); c.save(); path(room.poly); c.clip(); c.fillStyle = fl[0]; c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
  c.globalAlpha = 0.16; if (fl[1] === 0 || fl[1] === 1) { for (let y = b[1], i = 0; y < b[3]; y += 14, i++) { seg([b[0], y], [b[2], y], 0.7, '#2B1A0C'); for (let x = b[0] - 160 + (i * 67) % 160; x < b[2]; x += 160) seg([x, y], [x, y + 14], 0.7, '#2B1A0C'); } } else if (fl[1] < 4) for (let q = 60; q < 1500; q += 60) { seg([b[0] + q, b[1]], [b[0] + q, b[3]], 0.8, '#444'); seg([b[0], b[1] + q], [b[2], b[1] + q], 0.8, '#444'); } c.globalAlpha = 1; ws.forEach((w, i) => seg(onWall(w, -8, 4), onWall(w, w.len + 8, 4), 8, wallColour(room, i, -1, st))); // the paint, seen from above
  const L = room.items.slice().sort((p, q) => (FLAT(q.kind) - FLAT(p.kind)) || p.h - q.h);
  for (const it of L) { const p = o.pose ? o.pose.get(it.id) : { x: it.x, y: it.y, r: it.r, k: 1 }; if (!p || p.k < 0.02) continue; c.save(); c.translate(p.x, p.y); c.rotate(p.r * RAD); c.scale(p.k, p.k); drawPiece(c, it, st, o.hot === it.id); c.restore(); }
  const g = o.light; if (g && !g.free) { const k = clamp((g.alt + 4) / 16, 0, 1); if (g.dir) for (const [p, q] of patches(room, g.dir)) { c.save(); path(p); c.clip(); path(q); c.globalCompositeOperation = 'soft-light'; c.fillStyle = '#FFE27A'; c.fill(); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(255,206,31,' + 0.3 * k + ')'; c.fill(); c.restore(); }
    if (k < 1) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${[92, 98, 140].map(v => Math.round(255 - (255 - v) * (1 - k) * (g.lamps ? 0.72 : 1))).join()})`; c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); c.restore(); }
    if (g.lamps > 0.02) for (const [x, , y, a] of lampsOf(room)) { const r = 70 + 90 * a, f = c.createRadialGradient(x, y, 4, x, y, r); f.addColorStop(0, `rgba(255,196,110,${0.55 * g.lamps * Math.min(1, 0.5 + a / 2)})`); f.addColorStop(1, 'rgba(255,190,100,0)'); c.fillStyle = f; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }
  c.restore();
  for (const q of room.openings) {
    const w = ws[q.wall], A = onWall(w, q.at, -6), B = onWall(w, q.at + q.w, -6); if (!w) continue;
    if (q.kind === 'window' || q.kind === 'balcony') { seg(A, B, 12.4, '#F4F2EC'); seg(A, B, 3, '#8FB9CF'); } else { seg(A, B, 12.4, '#EFE8DB'); if (q.kind === 'door') { const hb = q.hinge === 'b', n = q.swing === 'out' ? -1 : 1, h = onWall(w, hb ? q.at + q.w : q.at, q.swing === 'out' ? -12 : 0), e = [h[0] + w.n[0] * q.w * n, h[1] + w.n[1] * q.w * n], a0 = Math.atan2(w.n[1] * n, w.n[0] * n), a1 = Math.atan2(w.t[1] * (hb ? -1 : 1), w.t[0] * (hb ? -1 : 1)), d = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; seg(h, e, 3.4, '#2B2620'); c.beginPath(); c.arc(h[0], h[1], q.w, a0, a1, d < 0); c.lineWidth = 1.2; c.strokeStyle = 'rgba(43,38,32,.55)'; c.stroke(); } }
  }
  if (o.tapes !== false) for (const w of ws) if (w.len > 60 && (w.n[1] < -0.7 || w.n[0] > 0.7)) flatTape(c, onWall(w, 0, -29), onWall(w, w.len, -29), w.len, 20);
  c.restore(); return { s, ox, oy };
}
export function flatTape(c, a, b, cm, wide, text) {
  let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy); if (l < 2) return; let r = Math.atan2(dy, dx); if (r > 1.6 || r < -1.58) { r += Math.PI; [a, b] = [b, a]; } c.save(); c.translate(a[0], a[1]); c.rotate(r); c.fillStyle = TAPE; c.fillRect(0, -wide / 2, l, wide); c.fillStyle = INK; const t = text || mark(cm); let f = wide * 0.82; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${f}px ${FONT}`; let m = c.measureText(t).width; if (m > l * 0.86) { f *= l * 0.86 / m; c.font = `600 ${f}px ${FONT}`; m = l * 0.86; }
  for (let i = 5; i < l; i += 5) if (Math.abs(i - l / 2) > m / 2 + wide * 0.2) c.fillRect(i - 0.35, -wide / 2, 0.7, wide * (i % 10 ? 0.22 : 0.4)); c.fillText(t, l / 2, wide * 0.05); c.restore();
}
export function drawPiece(c, it, st, hot) {
  const { w, d } = it, kind = kindOf(it).as || it.kind, disc = !!kindOf(it).disc, X = -w / 2, Y = -d / 2, soft = ['sofa', 'corner', 'armchair'].includes(kind), bed = kind === 'bed' || kind === 'single', col = it.c && !bed ? it.c : soft ? (kind === 'armchair' ? st.fabric2 : st.fabric) : bed ? '#F3F0E8' : kind === 'rug' ? st.rug : kind === 'plant' ? '#5E8C52' : kind === 'pouf' ? st.cushB : ['wardrobe', 'shoes', 'counter', 'sink', 'hob', 'island'].includes(kind) ? st.door : ['wc', 'basin', 'bath', 'shower', 'fridge', 'washer'].includes(kind) ? '#F2F0EA' : kind === 'lamp' ? '#F6E7BE' : st.wood;
  const box = (x, y, w, h, r, f, line = 1) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } if (line) { c.lineWidth = line; c.strokeStyle = 'rgba(30,22,14,.55)'; c.stroke(); } };
  for (const k of chairs(it)) { c.save(); c.translate(k.x, k.y); c.rotate(k.r * RAD); box(-21, -21, 42, 42, 8, st.fabric2); box(-20, -23, 40, 6, 3, st.wood2); c.restore(); }
  if (kind !== 'rug') { c.save(); c.shadowColor = 'rgba(20,12,4,.35)'; c.shadowBlur = clamp(it.h * 0.12, 4, 22); c.shadowOffsetY = 3; }
  if (kind === 'corner') { const m = Math.min(95, d * 0.6), q = Math.min(95, w * 0.42), s = it.flip ? -1 : 1; box(X, Y, w, m, 9, col); box(s > 0 ? w / 2 - q : X, Y, q, d, 9, col); } else if (disc || ['round', 'pouf', 'lamp', 'plant'].includes(kind)) { c.beginPath(); c.ellipse(0, 0, w / 2, d / 2, 0, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(30,22,14,.55)'; c.stroke(); } else box(X, Y, w, d, soft ? 10 : bed ? 5 : kind === 'rug' ? 1 : 2.5, col);
  if (kind !== 'rug') c.restore(); const thin = 'rgba(30,22,14,.35)', ln = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = 0.9; c.strokeStyle = thin; c.stroke(); };
  if (kind === 'sofa' || kind === 'armchair') { const a = kind === 'sofa' ? 16 : 11, n = kind === 'sofa' ? Math.max(2, Math.round((w - 32) / 72)) : 1, q = (w - 2 * a) / n; box(X, Y, a, d, 6, null, 0.9); box(w / 2 - a, Y, a, d, 6, null, 0.9); for (let i = 0; i < n; i++) { box(X + a + q * i, Y + 3, q, 20, 6, null, 0.8); box(X + a + q * i, Y + 23, q, d - 24, 7, null, 0.8); } if (kind === 'sofa') box(X + a + 5, Y + 17, 34, 13, 5, st.cushA, 0.8); }
  if (bed) { box(X, Y, w, 9, 3, it.c || st.fabric2, 0.9); const n = w > 125 ? 2 : 1, q = Math.min(68, w * (n > 1 ? 0.42 : 0.7)); for (let i = 0; i < n; i++) box((n > 1 ? (i ? 1 : -1) * w * 0.24 : 0) - q / 2, Y + 14, q, 38, 9, '#FFFFFF', 0.9); box(X + 1, Y + d * 0.62, w - 2, d * 0.27, 4, st.cushA, 0.8); }
  if (['wardrobe', 'bookcase', 'sideboard', 'shelf', 'dresser', 'tv'].includes(kind)) { const n = Math.max(2, Math.round(w / 50)); for (let i = 1; i < n; i++) ln(X + w * i / n, d / 2 - 5, X + w * i / n, d / 2); ln(X, d / 2 - 5, w / 2, d / 2 - 5); } if (kind === 'tv') box(-Math.min(w, 120) / 2, -3, Math.min(w, 120), 5, 1, '#1B1C1E', 0);
  if (kind === 'rug' && !disc) box(X + 9, Y + 9, w - 18, d - 18, 1, null, 2); if (kind === 'plant') for (let i = 0; i < 9; i++) { c.save(); c.rotate(i * 2.4); c.beginPath(); c.ellipse(w * 0.27, 0, w * 0.22, w * 0.08, 0, 0, 7); c.fillStyle = i % 2 ? '#4F7D45' : '#6E9C60'; c.fill(); c.restore(); }
  if (hot) box(X - 3, Y - 3, w + 6, d + 6, 6, null, 5);
}

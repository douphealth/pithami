/* How things look from above. Pure drawing on a canvas: used on the screen, in the picture to send,
   on paper and in the small buttons. Centimetres for the room and its things, screen pixels for tapes. */
import { walls, onWall, bounds, inside, toWorld, toLocal } from './geom.js';
import { chairs, parts, flat, KINDS, arms, bent, openOf } from './catalog.js';
import more, { FRONT } from './draw-more.js';

export const NUM = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "sans-serif-condensed", "HelveticaNeue-CondensedBold", "Arial Narrow", sans-serif';
export const T = 14; // wall thickness on the drawing, cm
const TAU = Math.PI * 2, DEG = Math.PI / 180;

/* six colour schemes, same names as in the live app. wall = paint, f = main fabric, a and b = cushions, w = wood */
export const STYLES = {
  shutter: { wall: '#7FB7AA', f: '#7FB5A9', a: '#F6EFE0', b: '#E77F5F', w: '#E6C79C' },
  pome: { wall: '#D98A86', f: '#C9656B', a: '#F7DCCB', b: '#7D2B3A', w: '#DDB58C' },
  olive: { wall: '#AEB878', f: '#A3AF6E', a: '#F6EFD8', b: '#D9743F', w: '#E3C08D' },
  lavender: { wall: '#ADA3D8', f: '#A79CD6', a: '#F4EEFB', b: '#5E4FA0', w: '#E2C49F' },
  night: { wall: '#5E7C8C', f: '#C9814B', a: '#EFE6D2', b: '#2F4D60', w: '#C99868' },
  chalk: { wall: '#C9C6BE', f: '#D9D5CB', a: '#FBFAF6', b: '#4A4A47', w: '#E6CFAA' }
};
/* floor: base, line; light then dark */
export const FLOORS = {
  oak: ['#FCF6EC', '#EBDCC5', '#24322F', '#30413D'], walnut: ['#E9D6C3', '#D3B79C', '#2D2A26', '#3C3731'], herring: ['#FAF1E2', '#E8D5B8', '#262F2B', '#333E39'],
  tile: ['#F7F8F6', '#DFE4E0', '#202D2C', '#2E3F3D'], marble: ['#FBFBFA', '#E1E4E4', '#222B2E', '#313D41'], mosaic: ['#F8F5EF', '#D9CFC0', '#25302E', '#46534F']
};
export function mix(a, b, k) { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
const cache = {};
export function palette(style, dark) {
  const key = style + (dark ? 1 : 0); if (cache[key]) return cache[key]; const s = STYLES[style] || STYLES.shutter, k = dark ? '#16211F' : '#FFFFFF', q = dark ? 0.34 : 0;
  return cache[key] = {
    dark, ink: dark ? '#DCEBE6' : '#14302D', line: dark ? '#E4F0EC' : '#17332F', wall: dark ? '#CFE2DC' : '#17332F', paint: mix(s.wall, k, dark ? 0.2 : 0), paper: dark ? '#22312E' : '#FFFFFF',
    f: mix(s.f, k, q), f2: mix(mix(s.f, '#FFFFFF', 0.24), k, q), f3: mix(mix(s.f, '#0B2320', 0.16), k, q), a: mix(s.a, k, q), b: mix(s.b, k, q * 0.6), w: mix(s.w, k, q + (dark ? 0.08 : 0)), w2: mix(mix(s.w, '#5A3A1C', 0.28), k, q), w3: mix(mix(s.w, '#FFFFFF', 0.3), k, q),
    white: dark ? '#AEBFBA' : '#FFFFFF', linen: dark ? '#8FA19C' : '#F3F1EA', metal: dark ? '#7F918D' : '#C9D3D2', screen: dark ? '#0A1211' : '#22302F', glass: dark ? '#4A6E7B' : '#CBE7F2', leaf: dark ? '#4F8257' : '#6FAE6E', leaf2: dark ? '#3D6B49' : '#4E8F5B', stone: dark ? '#66777A' : '#E3E7E6',
    shade: dark ? 'rgba(0,0,0,.55)' : 'rgba(18,44,41,.30)', red: dark ? '#FF7259' : '#D7371F', orange: dark ? '#FFA94D' : '#C96A00', green: dark ? '#3FE08A' : '#22B865'
  };
}

/* ---------- pen: the canvas, one screen pixel in cm, the colours ---------- */
let c, u, P, still = false;
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const ink = (fill, stroke) => { if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = stroke * 1.25 * u; c.strokeStyle = P.line; c.stroke(); } };
const box = (x, y, w, h, r, fill, stroke = 1) => { if (w <= 0 || h <= 0) return; rr(x, y, w, h, r); ink(fill, stroke); };
const oval = (x, y, a, b, fill, stroke = 1, turn = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), turn, 0, TAU); ink(fill, stroke); };
const line = (w, al, ...p) => { const was = c.globalAlpha; c.globalAlpha = was * al; c.lineWidth = w * u; c.strokeStyle = P.line; c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.stroke(); c.globalAlpha = was; };
const turned = (x, y, r, f) => { c.save(); c.translate(x, y); c.rotate(r * DEG); f(); c.restore(); };
const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const grain = (x, y, w, d, along) => { const n = Math.max(1, Math.round((along ? d : w) / 17)), p = []; for (let i = 1; i <= n; i++) { const k = i / (n + 1), a = 0.08 + rnd(i) * 0.25, b = 0.66 + rnd(i + 9) * 0.28; if (along) p.push(x + w * a, y + d * k, x + w * b, y + d * k); else p.push(x + w * k, y + d * a, x + w * k, y + d * b); } line(0.9, 0.16, ...p); };
const cushion = (x, y, s, r, fill) => turned(x, y, r, () => { rr(-s / 2, -s * 0.24, s, s * 0.48, s * 0.17); ink(fill, 0.9); line(0.8, 0.35, -s * 0.3, 0, s * 0.3, 0); });
const seat = q => turned(q.x, q.y, q.r, () => { box(-20, -17, 40, 38, 9, P.f2); box(-21, -22, 42, 8, 4, P.w2); });
const cup = (x, y) => { oval(x, y, 4.2, 4.2, P.white, 0.8); oval(x, y, 2.4, 2.4, P.w2, 0); };
const knobs = (x, y, w, n) => { for (let i = 0; i < n; i++) { c.fillStyle = P.line; c.beginPath(); c.arc(x + w * (i + 0.5) / n, y, 1.5, 0, TAU); c.fill(); } };
const fronts = (w, d, n) => { box(-w / 2, d / 2 - 4, w, 4, 0.5, P.w2, 0.9); const p = []; for (let i = 1; i < n; i++) p.push(-w / 2 + w * i / n, d / 2 - 4, -w / 2 + w * i / n, d / 2); if (p.length) line(1, 1, ...p); };

function couch(w, d, arms, seats) {
  const x = -w / 2, y = -d / 2, bk = Math.min(27, d * 0.3), iw = w - 2 * arms;
  box(x, y, w, d, 12, P.f3);
  for (let i = 0; i < seats; i++) box(x + arms + iw * i / seats, y + bk - 7, iw / seats, d - bk + 4, 9, P.f2);
  for (let i = 0; i < seats; i++) box(x + arms + iw * i / seats + 1, y + 4, iw / seats - 2, bk - 2, 8, P.f);
  box(x, y + 1, arms, d - 3, 8, P.f); box(-x - arms, y + 1, arms, d - 3, 8, P.f);
}
const D = {
  sofa(w, d) { const arm = Math.min(20, w * 0.11), n = Math.max(2, Math.round((w - 2 * arm) / 74)), y = -d / 2 + Math.min(27, d * 0.3) + 7; couch(w, d, arm, n); cushion(-w / 2 + arm + 20, y, 40, -14, P.a); if (w > 150) cushion(w / 2 - arm - 20, y, 40, 14, P.b); if (w > 200) cushion(w / 2 - arm - 45, y - 1, 34, 6, P.a); },
  corner(w, d, it) {
    const m = Math.min(95, d * 0.6), k = Math.min(95, w * 0.42), x = -w / 2, y = -d / 2, cx = w / 2 - k, L = w - k - 18, n = Math.max(1, Math.round(L / 72)); c.save(); c.scale(it.flip ? -1 : 1, 1);
    c.beginPath(); c.moveTo(x + 10, y); c.arcTo(-x, y, -x, y + d, 10); c.arcTo(-x, y + d, cx, y + d, 12); c.arcTo(cx, y + d, cx, y + m, 10); c.lineTo(cx, y + m); c.arcTo(x, y + m, x, y, 10); c.arcTo(x, y, -x, y, 10); c.closePath(); ink(P.f3, 1);
    for (let i = 0; i < n; i++) box(x + 18 + L * i / n, y + 20, L / n, m - 23, 8, P.f2); box(cx + 2, y + 20, k - 24, d - 24, 9, P.f2); for (let i = 0; i < n; i++) box(x + 19 + L * i / n, y + 4, L / n - 2, 22, 8, P.f); box(cx + 1, y + 4, k - 24, 22, 8, P.f); box(-x - 22, y + 4, 19, d - 9, 8, P.f); box(x, y + 1, 18, m - 3, 8, P.f); cushion(x + 40, y + 32, 38, -12, P.a); cushion(cx + k * 0.42, y + 33, 40, 12, P.b); c.restore();
  },
  armchair(w, d) { couch(w, d, Math.min(15, w * 0.18), 1); cushion(0, -d / 2 + 30, Math.min(38, w * 0.46), 4, P.b); },
  pouf(w, d) { oval(0, 0, w / 2, d / 2, P.f); oval(0, 0, w * 0.36, d * 0.36, P.f2, 0.7); const p = []; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; p.push(Math.cos(a) * w * 0.36, Math.sin(a) * d * 0.36, Math.cos(a) * w / 2, Math.sin(a) * d / 2); } line(0.9, 0.5, ...p); },
  chair(w, d) { box(-w / 2 + 2, -d / 2 + 4, w - 4, d - 6, 9, P.f2); box(-w / 2, -d / 2, w, 9, 4, P.w2); },
  coffee(w, d, it) { if (it.round) { oval(0, 0, w / 2, d / 2, P.w); oval(0, 0, w / 2 - 4, d / 2 - 4, null, 0.6); } else { box(-w / 2, -d / 2, w, d, 6, P.w); grain(-w / 2, -d / 2, w, d, w >= d); } turned(-w * 0.2, 0, -12, () => { box(-12, -8.5, 24, 17, 1.5, P.b, 0.9); box(-9, -6, 18, 12, 1, P.a, 0.7); }); cup(w * 0.24, d * 0.06); },
  tv(w, d, it) { const s = Math.min((it.inch || 0) * 2.54 * 0.872 || Math.min(w * 0.82, 145), Math.max(w, 60) * 1.25); box(-w / 2, -d / 2, w, d, 3, P.w); grain(-w / 2, -d / 2, w, d - 4, true); fronts(w, d, Math.max(2, Math.round(w / 55))); box(-20, -d * 0.14, 40, 13, 2, P.metal, 0.8); box(-s / 2, -d * 0.22, s, 6.5, 2, P.screen); },
  bookcase(w, d) {
    box(-w / 2, -d / 2, w, d, 1.5, P.w2); box(-w / 2 + 2.5, -d / 2 + 2.5, w - 5, d - 4, 0.5, P.w3, 0.7); const col = [P.f, P.b, P.a, P.w, P.f3, P.white], n = Math.max(1, Math.round(w / 60)), p = []; let x = -w / 2 + 5;
    for (let i = 1; x < w / 2 - 8; i++) { const t = 3 + rnd(i) * 4, h = (d - 10) * (0.62 + rnd(i + 40) * 0.32); if (x + t > w / 2 - 5) break; box(x, d / 2 - 3.5 - h, t, h, 0, col[Math.floor(rnd(i + 7) * 6)], 0.6); x += t; if (rnd(i + 3) > 0.86) x += 6; }
    for (let k = 1; k < n; k++) p.push(-w / 2 + w * k / n, -d / 2, -w / 2 + w * k / n, d / 2); if (p.length) line(1.4, 1, ...p);
  },
  sideboard(w, d) { box(-w / 2, -d / 2, w, d, 2.5, P.w); grain(-w / 2, -d / 2, w, d - 5, true); const n = Math.max(2, Math.round(w / 50)), r = Math.min(9, d * 0.24); fronts(w, d, n); knobs(-w / 2, d / 2 + 1, w, n); oval(w * 0.3, -d * 0.06, r, r, P.a, 0.9); oval(w * 0.3, -d * 0.06, 4, 4, P.f3, 0.6); if (w > 90) box(-w * 0.34, -d * 0.24, 26, d * 0.34, 1, P.f2, 0.8); },
  console(w, d) { box(-w / 2, -d / 2, w, d, 2, P.w); grain(-w / 2, -d / 2, w, d, true); oval(-w * 0.28, 0, d * 0.24, d * 0.24, P.a, 0.9); },
  dresser(w, d) { box(-w / 2, -d / 2, w, d, 2.5, P.w); grain(-w / 2, -d / 2, w, d - 5, true); const n = w > 85 ? 2 : 1; fronts(w, d, n); knobs(-w / 2, d / 2 + 1, w, n * 2); oval(w * 0.27, -d * 0.1, 8, 8, P.leaf, 0.9); oval(w * 0.27, -d * 0.1, 4, 4, P.leaf2, 0); box(-w * 0.36, -d * 0.28, 20, d * 0.32, 1, P.white, 0.8); },
  box(w, d) { box(-w / 2, -d / 2, w, d, 3, P.w3); line(0.9, 0.5, -w / 2, -d / 2, w / 2, d / 2, w / 2, -d / 2, -w / 2, d / 2); },
  dining(w, d, it) { const C = sat(it); C.forEach(seat); box(-w / 2, -d / 2, w, d, 4, P.w); grain(-w / 2, -d / 2, w, d, w >= d); for (const q of C) { const px = Math.max(-w / 2 + 17, Math.min(w / 2 - 17, q.x)), py = Math.max(-d / 2 + 17, Math.min(d / 2 - 17, q.y)); oval(px, py, 11, 11, P.white, 0.8); oval(px, py, 7, 7, null, 0.5); } if (w > 130) { oval(0, 0, 11, 11, P.f, 0.9); oval(-3, -2, 4.2, 4.2, P.b, 0.6); oval(4, 1, 4.2, 4.2, P.leaf, 0.6); } },
  round(w, d, it) { const C = sat(it); C.forEach(seat); oval(0, 0, w / 2, d / 2, P.w); oval(0, 0, w / 2 - 4, d / 2 - 4, null, 0.5); for (const q of C) { const k = (w / 2 - 17) / (Math.hypot(q.x, q.y) || 1); oval(q.x * k, q.y * k, 11, 11, P.white, 0.8); } oval(0, 0, 9, 9, P.f, 0.9); },
  bench(w, d) { box(-w / 2, -d / 2, w, d, 4, P.w); box(-w / 2 + 3, -d / 2 + 3, w - 6, d - 6, 5, P.f2, 0.9); },
  bed(w, d) {
    const x = -w / 2, y = -d / 2, n = w > 119 ? 2 : 1, pw = Math.min(68, (w - 14) / n - 5), t = y + 66; box(x, y, w, d, 5, P.w); box(x, y, w, 9, 3, P.w2); box(x + 3.5, y + 9, w - 7, d - 13, 8, P.linen);
    const fold = (...q) => { c.globalAlpha = 0.28; c.lineWidth = u; c.strokeStyle = P.line; c.beginPath(); for (let i = 0; i < q.length; i += 6) { c.moveTo(q[i], q[i + 1]); c.quadraticCurveTo(q[i + 2], q[i + 3], q[i + 4], q[i + 5]); } c.stroke(); c.globalAlpha = 1; };
    for (let i = 0; i < n; i++) turned(n === 1 ? 0 : (i ? 1 : -1) * (pw / 2 + 2.5), y + 33, i ? 2 : -2, () => { box(-pw / 2, -20, pw, 40, 13, P.white); fold(-pw * 0.34, -8, 0, -2, pw * 0.34, -8); }); if (n === 2) cushion(0, y + 52, 44, 0, P.b);
    box(x + 1.5, t, w - 3, d - 69, 9, P.f2); box(x + 1.5, t, w - 3, 19, 6, P.a); fold(x + w * 0.2, t + 26, x + w * 0.28, t + d * 0.24, x + w * 0.16, y + d - 54, x + w * 0.62, t + 24, x + w * 0.52, t + d * 0.24, x + w * 0.66, y + d - 54, x + w * 0.86, t + 28, x + w * 0.8, t + d * 0.24, x + w * 0.9, y + d - 54); box(x + 1.5, y + d - 50, w - 3, 26, 3, P.f, 0.9);
  },
  crib(w, d) { box(-w / 2, -d / 2, w, d, 4, P.w); box(-w / 2 + 5, -d / 2 + 5, w - 10, d - 10, 4, P.linen); box(-w / 2 + 10, -d / 2 + 10, w - 20, 22, 8, P.white, 0.9); box(-w / 2 + 6, -d / 2 + 48, w - 12, d - 55, 6, P.f2); },
  night(w, d) { box(-w / 2, -d / 2, w, d, 2.5, P.w); fronts(w, d, 1); knobs(-w / 2, d / 2 + 1, w, 1); const r = Math.min(w, d) * 0.3; oval(-w * 0.1, -d * 0.08, r, r, P.a); oval(-w * 0.1, -d * 0.08, r * 0.4, r * 0.4, P.white, 0.6); },
  wardrobe(w, d, it) {
    const x = -w / 2, y = -d / 2, n = Math.max(2, Math.round(w / (it.slide ? 95 : 50))), col = [P.f, P.b, P.a, P.f3, P.white, P.f2]; box(x, y, w, d, 1.5, P.w2); box(x + 3, y + 3, w - 6, d - 9, 0.5, P.w3, 0.8); line(2.2, 0.8, x + 4, y + d * 0.46, -x - 4, y + d * 0.46);
    for (let i = 0, k = x + 9; k < -x - 8; i++, k += 7 + rnd(i) * 4) { const h = d * (0.3 + rnd(i + 5) * 0.08); if (rnd(i + 21) < 0.12) continue; turned(k, y + d * 0.46, (rnd(i + 11) - 0.5) * 16, () => box(-2, -h, 4, h * 2, 2, col[Math.floor(rnd(i + 31) * 6)], 0.8)); }
    if (it.slide) { box(x, y + d - 8, w, 8, 0.5, P.w2, 0.9); for (let i = 0; i < n; i++) { const a = x + w * i / n - (i ? 3 : 0), b = x + w * (i + 1) / n + (i < n - 1 ? 3 : 0); box(a, y + d - (i % 2 ? 4 : 7.6), b - a, 3.6, 0.5, i % 2 ? P.w : P.glass, 0.9); } return; }
    for (let i = 0; i < n; i++) { box(x + w * i / n, y + d - 5, w / n, 5, 0.5, P.w); box(x + w * (i + (i % 2 || n % 2 && i === n - 1 ? 0.14 : 0.86)) / n - 2.5, y + d, 5, 2, 1, P.line, 0); }
  },
  mirror(w, d) { box(-w / 2, -d / 2, w, d, 2, P.w2); box(-w / 2 + 2, d / 2 - Math.min(5, d * 0.5), w - 4, Math.min(4, d * 0.4), 1, P.glass, 0.8); },
  desk(w, d, it) { if (it.seats !== 0) turned(0, d / 2 + 13, 180, () => { box(-22, -20, 44, 42, 13, P.f2); box(-19, -25, 38, 9, 4.5, P.f3); }); box(-w / 2, -d / 2, w, d, 3, P.w); grain(-w / 2, -d / 2, w, d, true); turned(0, d * 0.05, 0, () => { box(-17, -12, 34, 22, 2, P.metal); box(-14, -8, 28, 9, 1, P.screen, 0.5); box(-17, -15, 34, 4, 1.5, P.screen, 0.8); }); oval(w / 2 - 15, -d / 2 + 15, 8.5, 8.5, P.a); oval(w / 2 - 15, -d / 2 + 15, 3, 3, P.white, 0.5); turned(-w / 2 + 19, d * 0.02, -9, () => box(-8, -11, 16, 22, 1, P.white, 0.8)); cup(Math.min(w / 2 - 14, 31), d * 0.18); },
  piano(w, d) { box(-w / 2, -d / 2, w, d, 2, P.screen); const kd = Math.min(16, d * 0.28), y = d / 2 - kd, n = Math.round((w - 12) / 4.6), p = []; box(-w / 2 + 6, y, w - 12, kd, 1, P.white, 0.9); for (let i = 1; i < n; i++) p.push(-w / 2 + 6 + (w - 12) * i / n, y, -w / 2 + 6 + (w - 12) * i / n, d / 2); line(0.6, 0.6, ...p); c.fillStyle = P.screen; for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) c.fillRect(-w / 2 + 6 + (w - 12) * (i + 0.7) / n, y, (w - 12) / n * 0.6, kd * 0.6); },
  sink(w, d) { box(-w / 2, -d / 2, w, d, 1.5, P.stone); const b = Math.min(50, w - 12); box(-b / 2, -d / 2 + 12, b, d - 20, 6, P.metal); box(-b / 2 + 4, -d / 2 + 16, b - 8, d - 28, 5, P.white, 0.6); oval(0, 0, 2.4, 2.4, P.line, 0); box(-1.8, -d / 2 + 4, 3.6, 17, 1.8, P.white, 0.9); },
  hob(w, d) { box(-w / 2, -d / 2, w, d, 1.5, P.stone); box(-w / 2 + 4, -d / 2 + 5, w - 8, d - 14, 3, P.screen); for (const a of [-1, 1]) for (const b of [-1, 1]) { c.strokeStyle = P.metal; c.lineWidth = 1.4 * u; c.beginPath(); c.arc(a * w * 0.21, b * d * 0.18 - 2, a * b > 0 ? 9 : 7, 0, TAU); c.stroke(); } knobs(-w / 2 + 8, d / 2 - 4.5, w - 16, 5); },
  counter(w, d) { box(-w / 2, -d / 2, w, d, 1.5, P.stone); fronts(w, d, Math.max(1, Math.round(w / 60))); if (w > 70) { box(-w * 0.22, -d * 0.22, 32, 22, 3, P.w, 0.9); oval(-w * 0.22 + 20, -d * 0.22 + 11, 5, 5, P.b, 0.7); } },
  island(w, d) { box(-w / 2, -d / 2, w, d, 3, P.stone); box(-w / 2 + 5, -d / 2 + 5, w - 10, d - 10, 2, null, 0.5); box(-w * 0.25, -11, 34, 22, 3, P.w, 0.9); oval(w * 0.22, 0, 11, 11, P.white, 0.9); oval(w * 0.22 - 3, -1, 4, 4, P.b, 0.6); oval(w * 0.22 + 4, 2, 4, 4, P.leaf, 0.6); },
  fridge(w, d) { box(-w / 2, -d / 2, w, d, 3, P.white); box(-w / 2, d / 2 - 6, w, 6, 1.5, P.metal); box(-w / 2 + 5, d / 2, 14, 2.4, 1, P.line, 0); line(0.9, 0.35, -w * 0.3, -d * 0.2, w * 0.3, -d * 0.2, -w * 0.3, -d * 0.1, w * 0.3, -d * 0.1); },
  washer(w, d) { box(-w / 2, -d / 2, w, d, 4, P.white); const r = Math.min(w, d) * 0.3; oval(0, 3, r, r, P.metal); oval(0, 3, r * 0.76, r * 0.76, P.glass, 0.8); knobs(-w / 2 + 4, -d / 2 + 6, w * 0.4, 2); },
  lamp(w) { const r = w / 2, g = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1); g.addColorStop(0, 'rgba(255,236,170,.55)'); g.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 2.1, 0, TAU); c.fill(); oval(0, 0, r, r, P.a); oval(0, 0, r * 0.3, r * 0.3, P.white, 0.8); },
  plant(w, d) { const r = Math.min(w, d) / 2, n = r < 16 ? 5 : r < 34 ? 7 : 9; oval(0, 0, r * 0.5, r * 0.5, P.w2); if (r >= 34) for (let i = 0; i < 9; i++) turned(0, 0, i * 40 + 20, () => { oval(0, -r * 0.74, r * 0.15, r * 0.25, P.leaf2, 0.8); }); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) turned(0, 0, i * 360 / n + k * 26, () => { const L = r * (k ? 0.7 : 0.98), q = r * 0.24; c.beginPath(); c.moveTo(0, -r * 0.08); c.quadraticCurveTo(q * 1.5, -L * 0.55, 0, -L); c.quadraticCurveTo(-q * 1.5, -L * 0.55, 0, -r * 0.08); ink(k ? P.leaf : P.leaf2, 0.8); line(0.7, 0.4, 0, -r * 0.16, 0, -L * 0.8); }); },
  rug(w, d) { const x = -w / 2, y = -d / 2, p = []; if (w >= d) for (let i = 2; i < d - 1; i += 5) p.push(x, y + i, x - 4, y + i, -x, y + i, -x + 4, y + i); else for (let i = 2; i < w - 1; i += 5) p.push(x + i, y, x + i, y - 4, x + i, -y, x + i, -y + 4); line(0.8, 0.5, ...p); box(x, y, w, d, 1.5, P.a, 0.9); box(x + 8, y + 8, w - 16, d - 16, 1, null, 0.7); box(x + 13, y + 13, w - 26, d - 26, 1, mix(P.a, P.f, 0.22), 0.7); },
  shoes(w, d) { box(-w / 2, -d / 2, w, d, 2, P.w); const n = Math.max(1, Math.round(w / 45)); fronts(w, d, n); knobs(-w / 2, d / 2 + 1, w, n); },
  coat(w, d) { box(-w / 2, -d / 2, w, Math.min(8, d), 2, P.w2); const n = Math.max(3, Math.round(w / 16)), col = [P.f, P.b, P.a, P.f3]; for (let i = 0; i < n; i++) turned(-w / 2 + w * (i + 0.5) / n, 2, (rnd(i) - 0.5) * 14, () => box(-4, -d / 2 + 4, 8, d - 8, 4, col[i % 4], 0.9)); },
  wc(w, d) { box(-w / 2, -d / 2, w, 19, 4, P.white); oval(0, 9, w / 2 - 1, (d - 18) / 2, P.white); oval(0, 11, w / 2 - 7, (d - 18) / 2 - 7, P.stone, 0.8); },
  basin(w, d) { box(-w / 2, -d / 2, w, d, 5, P.white); oval(0, 4, Math.min(w * 0.36, 28), d * 0.3, P.stone, 0.9); oval(0, 4, 2, 2, P.line, 0); box(-1.8, -d / 2 + 3, 3.6, 14, 1.8, P.metal, 0.9); },
  bath(w, d) { box(-w / 2, -d / 2, w, d, 7, P.white); box(-w / 2 + 7, -d / 2 + 7, w - 14, d - 14, 26, P.glass, 0.9); oval(-w / 2 + 24, 0, 2.6, 2.6, P.line, 0); },
  shower(w, d) { box(-w / 2, -d / 2, w, d, 3, P.white); box(-w / 2 + 4, -d / 2 + 4, w - 8, d - 8, 2, P.glass, 0.7); oval(0, 0, 3.4, 3.4, P.metal, 0.9); oval(-w / 2 + 16, -d / 2 + 16, 9, 9, P.metal, 0.9); }
};
more(D, { box, oval, line, turned, rnd, grain, cushion, seat, cup, knobs, fronts, couch, ink, rr, sat: it => sat(it), get c() { return c; }, get u() { return u; }, get P() { return P; }, get still() { return still; } });
/* a Christmas tree from above: tiers of branches, a star */
D.xmas = (w, d) => { const r = Math.min(w, d) / 2; for (let k = 0; k < 4; k++) { const R = r * (1 - k * 0.24), n = 18 - 3 * k; c.beginPath(); for (let i = 0; i <= 2 * n; i++) { const a = (i / n + k * 0.13) * Math.PI, q = i % 2 ? R * 0.84 : R; c[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, -Math.cos(a) * q); } c.closePath(); ink(k % 2 ? P.leaf : P.leaf2, 0.8); } for (let i = 0; i < 9; i++) turned(0, 0, i * 137.5, () => oval(0, -r * (0.3 + 0.07 * i), Math.max(1.6, r * 0.05), Math.max(1.6, r * 0.05), i % 2 ? '#C8433B' : '#E3B341', 0.5)); oval(0, 0, Math.max(2, r * 0.09), Math.max(2, r * 0.09), '#E3B341', 0.7); };
D.shelf = D.bookcase; D.chest = D.dresser; D.single = D.bed; D.other = D.thing = D.box; D.sofa2 = D.sofa;

/* one piece, centre at 0,0, back towards the top. px = screen pixels per cm */
export function piece(ctx, it, px, pal) { c = ctx; u = 1 / px; P = pal; c.lineJoin = 'round'; c.lineCap = 'round'; (D[it.kind] || D.box)(it.w, it.d, it); }
const roundish = it => (KINDS[it.kind] || {}).disc || it.kind === 'oval' || it.kind === 'bbq' && it.w < 75 || it.round;
/* what one can see the floor through throws its shadow, but is not laid out as a solid body first */
const AIRY = new Set(['office', 'clothesrail', 'highchair', 'bike', 'pram', 'bicycle', 'parasol', 'bbq', 'rack', 'bidet', 'wc', 'towelrail', 'cornerbath', 'coat', 'speaker', 'treadmill', 'plant']);
/* soft shadow under a piece; taller things throw a longer one. dpr because blur ignores the scale of the canvas */
export function shadow(ctx, it, px, dpr, pal, lift = 0) {
  if (KINDS[it.kind] && KINDS[it.kind].flat) return; const h = Math.min(1, (it.h || 60) / 200); ctx.save(); ctx.shadowColor = pal.shade; const off = AIRY.has(it.kind) ? 20000 : 0; if (off) { const t = ctx.getTransform(); ctx.setTransform(t.a, t.b, t.c, t.d, t.e - off, t.f); ctx.globalAlpha *= 0.62; } ctx.shadowBlur = (7 + h * 9 + lift * 14) * dpr; ctx.shadowOffsetX = (1 + h * 3 + lift * 2) * dpr + off; ctx.shadowOffsetY = (2 + h * 5 + lift * 10) * dpr; ctx.fillStyle = pal.f3; ctx.beginPath();
  if (roundish(it)) ctx.ellipse(0, 0, Math.max(1, it.w / 2 - 1), Math.max(1, it.d / 2 - 1), 0, 0, TAU); else for (const q of parts({ ...it, x: 0, y: 0, r: 0 })) ctx.rect(q.x - q.w / 2 + 1.5, q.y - q.d / 2 + 1.5, q.w - 3, q.d - 3); ctx.fill(); ctx.restore();
}
export function placed(ctx, it, f) { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.r * DEG); f(); ctx.restore(); }
/* outline of the solid part, for the ring around the chosen piece */
export function outline(ctx, it, grow) {
  ctx.beginPath(); const X = it.w / 2 + grow, Y = it.d / 2 + grow; if (roundish(it)) { ctx.ellipse(0, 0, X, Y, 0, 0, TAU); return; }
  if (bent(it)) { const { m, c: k, s: f } = arms(it), a = f * (it.w / 2 - k - grow), b = -it.d / 2 + m + grow; ctx.moveTo(-X * f, -Y); ctx.lineTo(X * f, -Y); ctx.lineTo(X * f, Y); ctx.lineTo(a, Y); ctx.lineTo(a, b); ctx.lineTo(-X * f, b); ctx.closePath(); return; }
  roundPath(ctx, -X, -Y, 2 * X, 2 * Y, Math.min(8 + grow, it.w / 2, it.d / 2));
}

/* ---------- the room ---------- */
export const trace = (ctx, p) => { p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };
export function outer(ws, th = T) { const n = ws.length; return ws.map((w, i) => { const a = ws[(i + n - 1) % n], q = 1 + a.n[0] * w.n[0] + a.n[1] * w.n[1]; return Math.abs(q) < 0.05 ? [w.a[0] - w.n[0] * th, w.a[1] - w.n[1] * th] : [w.a[0] - (a.n[0] + w.n[0]) * th / q, w.a[1] - (a.n[1] + w.n[1]) * th / q]; }); }
export function floor(ctx, poly, kind, px, pal) {
  const F = FLOORS[kind] || FLOORS.oak, ln = F[pal.dark ? 3 : 1], b = bounds(poly), W = b[2] - b[0], H = b[3] - b[1]; ctx.save(); ctx.beginPath(); trace(ctx, poly); ctx.fillStyle = kind === 'none' ? '#FFFFFF' : F[pal.dark ? 2 : 0]; ctx.fill(); if (kind === 'none') { ctx.restore(); return; } ctx.clip(); ctx.strokeStyle = ln; ctx.lineWidth = 1 / px; ctx.beginPath();
  if (kind === 'tile' || kind === 'marble') { const s = kind === 'tile' ? 40 : 80; for (let x = b[0] + s; x < b[2]; x += s) { ctx.moveTo(x, b[1]); ctx.lineTo(x, b[3]); } for (let y = b[1] + s; y < b[3]; y += s) { ctx.moveTo(b[0], y); ctx.lineTo(b[2], y); } if (kind === 'marble') for (let i = 0; i < 14; i++) { let x = b[0] + rnd(i) * W, y = b[1] + rnd(i + 50) * H; ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += 14 + rnd(i * 7 + k) * 22; y += (rnd(i * 5 + k + 3) - 0.3) * 26; ctx.lineTo(x, y); } } ctx.stroke(); }
  else if (kind === 'mosaic') { const n = Math.min(900, W * H / 160); ctx.fillStyle = ln; for (let i = 0; i < n; i++) { const x = b[0] + rnd(i) * W, y = b[1] + rnd(i + 777) * H, r = 0.8 + rnd(i + 99) * 1.7; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); }
  else if (kind === 'herring') { const s = 15, k = 45; for (let y = b[1] - k; y < b[3] + k; y += s * 1.4142) for (let x = b[0]; x < b[2]; x += 2 * k) { ctx.moveTo(x, y); ctx.lineTo(x + k, y + k); ctx.lineTo(x + 2 * k, y); } for (let x = b[0]; x < b[2]; x += k) { ctx.moveTo(x, b[1]); ctx.lineTo(x, b[3]); } ctx.stroke(); }
  else { const s = 19; for (let y = b[1] + s, r = 0; y < b[3] + s; y += s, r++) { ctx.moveTo(b[0], y); ctx.lineTo(b[2], y); for (let x = b[0] + 40 + rnd(r) * 150; x < b[2]; x += 130 + rnd(r + 5) * 60) { ctx.moveTo(x, y - s); ctx.lineTo(x, y); } } ctx.stroke(); }
  ctx.restore();
}
/* walls with thickness */
export function shell(ctx, poly, px, dpr, pal, soft = true) {
  const out = outer(walls(poly)); ctx.save(); if (soft) { ctx.save(); ctx.shadowColor = pal.dark ? 'rgba(0,0,0,.5)' : 'rgba(18,44,41,.22)'; ctx.shadowBlur = 22 * dpr; ctx.shadowOffsetY = 8 * dpr; ctx.fillStyle = pal.wall; ctx.beginPath(); trace(ctx, out); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = pal.wall; ctx.beginPath(); trace(ctx, out); trace(ctx, poly); ctx.fill('evenodd'); ctx.restore();
}
/* the walls' colour as a band along the inside, and the shade they throw on the floor */
export function paint(ctx, poly, px, dpr, pal) { ctx.save(); ctx.beginPath(); trace(ctx, poly); ctx.clip(); ctx.lineJoin = 'miter'; ctx.strokeStyle = pal.paint; ctx.lineWidth = 7; ctx.shadowColor = pal.dark ? 'rgba(0,0,0,.5)' : 'rgba(18,44,41,.26)'; ctx.shadowBlur = 9 * dpr; ctx.shadowOffsetX = 2 * dpr; ctx.shadowOffsetY = 3 * dpr; ctx.beginPath(); trace(ctx, poly); ctx.stroke(); ctx.restore(); }
/* o: open 0..1 for the door, alpha, hot, floor */
export function opening(ctx, w, q, px, pal, o = {}) {
  const at = (a, off) => onWall(w, q.at + a, off), W = q.w, u1 = 1 / px, fl = FLOORS[o.floor] || FLOORS.oak, al = o.alpha || 1; ctx.save(); ctx.globalAlpha = al; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const poly = (...p) => { ctx.beginPath(); trace(ctx, p); }, L = (...p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) { ctx.moveTo(p[i][0], p[i][1]); ctx.lineTo(p[i + 1][0], p[i + 1][1]); } ctx.stroke(); };
  poly(at(0, 4), at(W, 4), at(W, -T), at(0, -T)); ctx.fillStyle = q.kind === 'window' ? pal.glass : o.floor === 'none' ? '#FFFFFF' : fl[pal.dark ? 2 : 0]; ctx.fill(); ctx.strokeStyle = pal.line; ctx.lineWidth = 1.3 * u1;
  if (q.kind === 'window') { poly(at(0, 0), at(W, 0), at(W, -T), at(0, -T)); ctx.stroke(); L(at(0, -T * 0.36), at(W, -T * 0.36), at(0, -T * 0.64), at(W, -T * 0.64)); if (W > 90) L(at(W / 2, -T * 0.36), at(W / 2, -T * 0.64)); poly(at(-3, 0), at(W + 3, 0), at(W + 3, 5), at(-3, 5)); ctx.fillStyle = pal.white; ctx.fill(); ctx.stroke(); }
  else {
    L(at(0, 0), at(0, -T), at(W, 0), at(W, -T)); if (q.kind === 'opening') { ctx.setLineDash([4 * u1, 4 * u1]); L(at(0, 0), at(W, 0), at(0, -T), at(W, -T)); ctx.setLineDash([]); }
    else if (q.kind === 'balcony' || q.swing === 'slide') { ctx.fillStyle = q.kind === 'balcony' ? pal.glass : pal.white; for (const [a, b, f] of [[0, W / 2 + 4, -4.5], [W / 2 - 4, W, -9.5]]) { poly(at(a, f + 2.4), at(b, f + 2.4), at(b, f - 2.4), at(a, f - 2.4)); ctx.fill(); ctx.stroke(); } }
  }
  if (q.kind === 'door' && q.swing !== 'slide') {
    const open = o.open === undefined ? 1 : o.open, inn = q.swing !== 'out', off = inn ? 0 : -T, hb = q.hinge === 'b', h = at(hb ? W : 0, off), z = at(hb ? 0 : W, off), a0 = Math.atan2(z[1] - h[1], z[0] - h[0]), s = (inn ? 1 : -1) * (hb ? -1 : 1), a1 = a0 + s * 90 * DEG * open;
    ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.arc(h[0], h[1], W, a0, a1, s < 0); ctx.closePath(); ctx.fillStyle = o.hot ? pal.red : pal.ink; ctx.globalAlpha = al * (o.hot ? 0.2 : 0.06); ctx.fill(); ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(h[0], h[1], W, a0, a1, s < 0); ctx.setLineDash([3.5 * u1, 4 * u1]); ctx.strokeStyle = o.hot ? pal.red : pal.line; ctx.lineWidth = 1.1 * u1; ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(h[0], h[1]); ctx.rotate(a1); ctx.beginPath(); ctx.rect(0, s > 0 ? -4.5 : 0, W, 4.5); ctx.fillStyle = pal.white; ctx.fill(); ctx.strokeStyle = pal.line; ctx.lineWidth = 1.3 * u1; ctx.stroke(); ctx.beginPath(); ctx.arc(W - 8, s > 0 ? 2.5 : -2.5, 2, 0, TAU); ctx.fillStyle = pal.line; ctx.fill();
  }
  ctx.restore();
}

/* ---------- the yellow tape, in screen pixels ---------- */
export function roundPath(ctx, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
/* o: size (letters), thick, px (screen pixels per cm, for the ticks), plate colour, grow 0..1, hook, stop, away (which side a number goes that does not fit) */
export function tape(ctx, a, b, text, o = {}) {
  const th = o.thick || 16, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) * (o.grow === undefined ? 1 : o.grow), fs = o.size || 13, px = o.px || 1, dpr = o.dpr || 1, an = Math.atan2(dy, dx); if (L < 1) return null;
  ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(an); if (o.soft !== false) { ctx.shadowColor = 'rgba(18,30,28,.35)'; ctx.shadowBlur = 5 * dpr; ctx.shadowOffsetY = 1.5 * dpr; } ctx.fillStyle = '#FFCE1F'; ctx.fillRect(0, -th / 2, L, th); ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(0, -th / 2, L, th * 0.3); ctx.fillStyle = 'rgba(150,95,0,.16)'; ctx.fillRect(0, th / 2 - th * 0.16, L, th * 0.16);
  const cm = px >= 3 ? 1 : px >= 1.35 ? 2 : px >= 0.5 ? 5 : 10; ctx.strokeStyle = '#1B1A12'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let k = cm; k * px < L - 1; k += cm) { const h = k % 50 === 0 ? 0.62 : k % 10 === 0 ? 0.44 : 0.24, x = Math.round(k * px * 2) / 2; ctx.moveTo(x, th / 2); ctx.lineTo(x, th / 2 - th * h); } ctx.stroke();
  ctx.fillStyle = '#8A9391'; if (o.hook !== false) ctx.fillRect(-2.5, -th / 2 - 1.5, 3, th + 4.5); if (o.stop) ctx.fillRect(L - 0.5, -th / 2 - 1.5, 3, th + 4.5);
  let R = null; if (text) {
    ctx.font = `700 ${fs}px ${NUM}`; const pw = ctx.measureText(text).width + fs * 0.7, read = Math.atan2(Math.sin(an + (o.turn || 0)), Math.cos(an + (o.turn || 0))), flip = read > Math.PI / 2 - 0.01 || read < -Math.PI / 2 - 0.01, side = L < pw + 6, off = side ? (o.away || 1) * (th / 2 + fs * 0.82) : 0, ph = Math.max(th, fs * 1.18); ctx.translate(L / 2, off); if (side) ctx.rotate(-an - (o.turn || 0)); else if (flip) ctx.rotate(Math.PI);
    ctx.fillStyle = o.plate || '#FFCE1F'; if (side || o.plate) { if (side) { ctx.shadowColor = 'rgba(18,30,28,.35)'; ctx.shadowBlur = 4 * dpr; } ctx.beginPath(); roundPath(ctx, -pw / 2, -ph / 2, pw, ph, 3); ctx.fill(); ctx.shadowColor = 'transparent'; } else ctx.fillRect(-pw / 2, -th / 2, pw, th);
    ctx.fillStyle = o.plate ? '#FFFFFF' : '#1B1A12'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, 0, fs * 0.355); R = { x: a[0] + Math.cos(an) * L / 2 - Math.sin(an) * off, y: a[1] + Math.sin(an) * L / 2 + Math.cos(an) * off, w: pw, h: ph };
  }
  ctx.restore(); return R;
}
/* where the tapes of the walls lie: outside, off pixels from the inner edge. A rectangle needs two. At an inward corner two tapes
   would cross, so there only the middle piece is laid. P turns cm into pixels, th is the width of the tape. */
export function wallTapes(poly, P, off, th) {
  const ws = walls(poly), n = ws.length, bent = i => { const a = ws[(i + n - 1) % n].t, b = ws[i % n].t; return a[0] * b[1] - a[1] * b[0] < -0.02; }, out = [];
  for (const w of ws) { if (n === 4 && w.i !== 0 && w.i !== 3) continue; const e = [w.n[0] * -off, w.n[1] * -off]; let a = P(w.a), b = P(w.b); a = [a[0] + e[0], a[1] + e[1]]; b = [b[0] + e[0], b[1] + e[1]]; if (n === 4 && w.i === 3) [a, b] = [b, a]; if (bent(w.i) || bent(w.i + 1)) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, cut = Math.min(off + th / 2 + 3, L / 2 - 10); if (cut > 0) { const v = [(b[0] - a[0]) / L * cut, (b[1] - a[1]) / L * cut]; a = [a[0] + v[0], a[1] + v[1]]; b = [b[0] - v[0], b[1] - v[1]]; } } out.push({ i: w.i, len: w.len, a, b }); } return out;
}
/* the case of the tape: what you hold to pull a wall. dir = way the tape runs into it */
export function tapeCase(ctx, x, y, dir, s, held, dpr) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir); ctx.shadowColor = 'rgba(18,30,28,.4)'; ctx.shadowBlur = (held ? 14 : 7) * dpr; ctx.shadowOffsetY = (held ? 5 : 2) * dpr; ctx.fillStyle = '#17332F'; ctx.beginPath(); roundPath(ctx, 0, -s / 2, s, s, s * 0.28); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.arc(s / 2, 0, s * 0.32, 0, TAU); ctx.fillStyle = '#FFCE1F'; ctx.fill(); ctx.fillStyle = '#17332F'; ctx.beginPath(); const k = s * 0.13; for (const q of [1, -1]) { ctx.moveTo(s / 2 + q * k * 1.75, 0); ctx.lineTo(s / 2 + q * k * 0.5, -k); ctx.lineTo(s / 2 + q * k * 0.5, k); ctx.closePath(); } ctx.fill(); ctx.restore();
}

/* the little person from above, real size: shoulders 46 cm. face = direction in radians, step = walking phase, side 0..1 = turned sideways to squeeze through */
export function person(ctx, x, y, face, step, side, px, dpr, pal, al = 1) {
  c = ctx; u = 1 / px; P = pal; c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(face - Math.PI / 2 + side * Math.PI / 2); const s = Math.sin(step) * 13 * (1 - side * 0.5), skin = '#F0C3A0', shoe = P.dark ? '#0F1C1A' : '#17332F';
  c.save(); c.shadowColor = P.shade; c.shadowBlur = 8 * dpr; c.shadowOffsetY = 4 * dpr; c.fillStyle = P.b; c.beginPath(); c.ellipse(0, 0, 21, 11, 0, 0, TAU); c.fill(); c.restore();
  oval(-9, 3 + s, 5, 10.5, shoe, 0); oval(9, 3 - s, 5, 10.5, shoe, 0); oval(-20, 2 - s * 0.7, 4.6, 8, skin, 0.9); oval(20, 2 + s * 0.7, 4.6, 8, skin, 0.9); oval(0, 0, 21, 10.5, P.b); oval(0, 5.5, 5, 6, skin, 0.9); oval(0, 0, 9.8, 10.2, '#5A3B28'); c.globalAlpha = al * 0.4; c.lineWidth = 0.8 * u; c.strokeStyle = '#F4D9C2'; c.beginPath(); c.arc(-1, -1, 5.5, Math.PI * 0.95, Math.PI * 1.7); c.stroke(); c.restore();
}

/* rugs first, then by the height of their upper edge, and last what hangs over everything */
const layer = it => { const k = KINDS[it.kind] || {}; return k.sky ? 2 : k.flat || it.kind === 'mat' ? 0 : 1; }, top = it => (it.h || 0) + ((KINDS[it.kind] || {}).up ? it.up === undefined ? KINDS[it.kind].up : it.up : 0);
export const order = items => items.slice().sort((a, b) => layer(a) - layer(b) || top(a) - top(b));
/* a whole room on any canvas: for pictures, paper and small previews. view = {s, x, y}: screen = cm * s + x. o.part: only 1 the walls, 2 the floor, 3 the rest, for rooms that touch */
export function scene(ctx, room, view, o = {}) {
  const pal = palette(room.style, o.dark), dpr = o.dpr || 1, ws = walls(room.poly), s = view.s, fl = o.plain ? 'none' : room.floor, soft = o.soft !== false, part = o.part || 0; ctx.save(); ctx.translate(view.x, view.y); ctx.scale(s, s); if (part < 2) shell(ctx, room.poly, s, dpr, pal, soft); if (part % 2 === 0) { floor(ctx, room.poly, fl, s, pal); if (!o.plain) paint(ctx, room.poly, s, dpr, pal); } if (part && part < 3) { ctx.restore(); return; }
  for (const q of room.openings) if (ws[q.wall]) opening(ctx, ws[q.wall], q, s, pal, { floor: fl });
  for (const it of order(room.items)) if (o.skip !== it.id) placed(ctx, it, () => { if (soft) shadow(ctx, it, s, dpr, pal); piece(ctx, tuck(room, it), s, pal); }); ctx.restore();
}
/* small picture of one piece for a button */
/* chairs that would stand in a wall or in another piece are not drawn: it.gone holds their numbers */
const sat = it => chairs(it).filter((_, k) => !(it.gone && it.gone.includes(k)));
export function tuck(room, it) {
  if ((KINDS[it.kind] || {}).role !== 'table') return it; const gone = []; chairs(it).forEach((q, k) => { for (const [dx, dy] of [[-16, -16], [16, -16], [16, 16], [-16, 16]]) { const p = toWorld(it, q.x + dx, q.y + dy); if (!inside(room.poly, p[0], p[1]) || room.items.some(o => o.id !== it.id && !flat(o) && parts(o).some(r => { const l = toLocal(r, p[0], p[1]); return Math.abs(l[0]) < r.w / 2 - 3 && Math.abs(l[1]) < r.d / 2 - 3; }))) { gone.push(k); break; } } }); return gone.length ? { ...it, gone } : it;
}
export function pictogram(cv, it, w, h, dark, style = 'shutter', max = 9) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), g = cv.getContext('2d'), K = KINDS[it.kind] || KINDS.other, both = K.role === 'table', extra = both ? it.seats === 0 ? 0 : 24 : K.role === 'desk' && it.seats !== 0 && it.kind !== 'cornerdesk' ? it.kind === 'standing' ? 40 : 33 : 0, pal = palette(style, dark); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  /* thin things on a wall are shown from the front, a sofa bed and a table that opens are shown open */
  const face = FRONT[it.kind], long = K.open ? openOf(it) : 0, fw = face && face.long ? it.d : it.w, W = face ? fw * 1.1 : Math.max(it.w + (it.pair ? 88 : 0), K.grow === 'w' ? long : 0) + (both && (K.disc || it.kind === 'oval' || it.seats > 4) ? 48 : 6), H = face ? Math.max(it.h * (face.air || 1.06), fw * 0.5) : (it.kind === 'sofabed' ? long : it.d) + extra * (both ? 2 : 1) + 8, s = Math.min((w - 8) / W, (h - 7) / H, max);
  g.scale(dpr, dpr); g.translate(w / 2, h / 2 - (both ? 0 : extra / 2 * s) - (it.kind === 'sofabed' ? (long - it.d) / 2 * s : 0)); g.scale(s, s); still = true;
  try { if (face) { c = g; u = 1 / s; P = pal; g.lineJoin = g.lineCap = 'round'; face(fw, it.h, it); } else piece(g, K.open && it.kind !== 'recliner' ? { ...it, show: true } : it, s, pal); if (it.pair) for (const x of [-1, 1]) { g.save(); g.translate(x * (it.w / 2 + 22), 20 - it.d / 2); piece(g, { kind: 'night', x: 0, y: 0, r: 0, w: 40, d: 40, h: 52 }, s, pal); g.restore(); } } finally { still = false; }
}

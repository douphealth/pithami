/* How much do I need? Sums from the real room: every shape, doors and windows taken off. Lengths in cm, areas in square metres. No DOM, no prices.
   Nothing is rounded before the last step; what is bought is rounded up. */
import { walls, area, perimeter, bounds } from './geom.js';
const { ceil, floor, max, min, PI, cos, sin, abs } = Math, E = 1e-6, up = v => ceil(v - E);
/* usual values, marked as usual in the app. cover = square metres per litre and coat, waste in percent by the way it is laid */
export const USUAL = { height: 270, coats: 2, cover: 11, waste: { straight: 7, diag: 12, herring: 15 }, pack: 2.2, tile: [60, 60, 3], bar: 240, skirtWaste: 8, roll: [53, 1005, 0], trim: 5, curtain: { over: 20, fold: 2, fabric: 140, hem: 25 } };
export const isDoor = o => o.kind !== 'window';

/* the room as numbers: floor, all round, walls with their holes */
export function measure(room, height) {
  const ws = walls(room.poly), H = height || room.h || USUAL.height, holes = room.openings.filter(o => ws[o.wall]).map(o => { const bottom = min(H, max(0, o.kind === 'window' ? (isFinite(o.sill) ? o.sill : 90) : o.sill || 0)), h = min(H - bottom, isFinite(o.h) ? o.h : o.kind === 'window' ? 120 : 210), w = max(0, min(o.w, ws[o.wall].len - (o.at || 0))); return { id: o.id, kind: o.kind, wall: o.wall, at: o.at || 0, w, h, bottom, m2: w * h / 1e4 }; });
  const gross = ws.map(w => w.len * H / 1e4), off = ws.map((w, i) => holes.filter(o => o.wall === i).reduce((s, o) => s + o.m2, 0)); return { H, floor: area(room.poly) / 1e4, round: perimeter(room.poly) / 100, walls: ws.map((w, i) => ({ len: w.len, gross: gross[i], off: off[i], net: max(0, gross[i] - off[i]) })), gross: gross.reduce((a, b) => a + b, 0), off: off.reduce((a, b) => a + b, 0), net: gross.reduce((s, g, i) => s + max(0, g - off[i]), 0), holes, doors: holes.filter(o => o.kind !== 'window' && o.bottom < 5).reduce((s, o) => s + o.w, 0) / 100 };
}
/* paint: litres exactly, and the tins that make them up */
export function paint(m, o) { const a = o.walls === false ? 0 : m.net, b = o.ceiling ? m.floor : 0, litres = (a + b) * o.coats / o.cover; return { walls: a, ceiling: b, litres, buy: up(litres * 2) / 2 }; }
/* floor: area with waste, packs, what is left over once the waste is cut away */
export function boards(m, o) { const need = m.floor * (1 + o.waste / 100), packs = up(need / o.pack); return { area: m.floor, need, packs, has: packs * o.pack, spare: Math.max(0, packs * o.pack - need) }; }
/* tiles: w x h cm, joint in mm. By area, and never fewer than whole tiles are needed to cover the floor row by row when they are laid straight */
export function tiles(m, o) { const j = (o.joint || 0) / 10, one = (o.w + j) * (o.h + j) / 1e4, bare = m.floor / one, count = up(bare * (1 + o.waste / 100)); return { area: m.floor, one, bare, count, m2: count * o.w * o.h / 1e4 }; }
/* skirting: all round without the doors, whole lengths. joined = pieces may be joined on a long wall */
export function skirting(m, o) { const net = max(0, m.round - m.doors), need = net * (1 + o.waste / 100); return { round: m.round, doors: m.doors, net, need, bars: up(need * 100 / o.bar) }; }
/* wallpaper: strips for every wall (a new strip begins in each corner), strips that one roll gives with the repeat, rolls */
export function paper(m, o, only) {
  const strip = m.H + (o.trim === undefined ? USUAL.trim : o.trim) * 2, cut = o.repeat > 0 ? up(strip / o.repeat) * o.repeat : strip, per = floor((o.l + E) / cut); const lens = m.walls.filter((w, i) => !only || only.includes(i)).map(w => w.len), strips = lens.reduce((s, l) => s + up(l / o.w), 0); return { strip, cut, per, strips, rolls: per > 0 ? up(strips / per) : Infinity };
}
/* curtain: rail, fabric across, how many widths of the bolt and how long each */
export function curtain(win, m, o) { const rail = win.w + 2 * o.over, across = rail * o.fold, drop = m.H - 10, widths = up(across / o.fabric), cut = drop + o.hem; return { rail, across, drop, cut, widths, metres: widths * cut / 100 }; }

/* ---------- how it lies, for the drawing ---------- */
/* boards or tiles as four-cornered shapes that cover the room, in the order in which they are laid: from one wall to the other. n is limited, a drawing needs no more */
export function pieces(poly, how, w, h, joint = 0, most = 1600) {
  const b = bounds(poly), X = b[2] - b[0], Y = b[3] - b[1], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, k = max(1, Math.sqrt((X * Y * 1.6) / (w * h) / most)), W = w * k, H = h * k, out = [], g = joint, cell = (x, y, q) => out.push(q); void cell;
  const box = (x, y, a, c, r) => { const co = cos(r), si = sin(r); return [[0, 0], [a, 0], [a, c], [0, c]].map(([p, q]) => [x + p * co - q * si, y + p * si + q * co]); };
  if (how === 'herring') { const L = max(W, H), S = min(W, H), R = PI / 4, D = (X + Y) / 1.3; for (let j = -ceil(D / S); j < D / S; j++) for (let i = -ceil(D / L) - 1; i < D / L + 1; i++) { const u = i * 2 * L + j * S, v = j * S; for (const [p, q, a, c] of [[u, v, L, S], [u - S, v, S, L]]) { const co = cos(R), si = sin(R); out.push(box(cx + p * co - q * si, cy + p * si + q * co, a - g, c - g, R)); } } }
  else { const r = how === 'diag' ? PI / 4 : 0, D = r ? (X + Y) / 1.4 : 0, x0 = r ? -D : -X / 2, y0 = r ? -D : -Y / 2, x1 = r ? D : X / 2, y1 = r ? D : Y / 2, n = ceil((y1 - y0) / H); for (let j = 0; j < n; j++) { const shift = how === 'boards' ? -((j * 0.37) % 1) * W : 0; for (let x = x0 + shift; x < x1; x += W) { const co = cos(r), si = sin(r), y = y0 + j * H; out.push(box(cx + x * co - y * si, cy + x * si + y * co, W - g, H - g, r)); } } }
  const hit = q => { const a = min(...q.map(p => p[0])), c = max(...q.map(p => p[0])), d = min(...q.map(p => p[1])), e = max(...q.map(p => p[1])); return c > b[0] && a < b[2] && e > b[1] && d < b[3]; }; const list = out.filter(hit); if (how !== 'boards' && how !== 'straight') list.sort((p, q) => p[0][0] + p[2][0] + p[0][1] + p[2][1] - q[0][0] - q[2][0] - q[0][1] - q[2][1]); void abs; return { list, scale: k };
}

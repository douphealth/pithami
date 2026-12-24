/* What can stand in a room. Sizes in cm as [smallest, largest, usual]; the usual ones come from audit/rivals-and-plan.md.
   use   = free depth the piece needs in front, so that a person can use it (fine from here on)
   back  = belongs with its back to a wall     tall = hides a window     flat = is walked on (rug)
   sizes = usual [w, d] to offer as buttons     role = how the engine treats it */
import { toWorld } from './geom.js';
const K = (g, w, d, h, o) => Object.assign({ g, w, d, h, use: 0 }, o);
export const KINDS = {
  sofa: K('living', [110, 400, 228], [70, 130, 95], [60, 110, 83], { use: 40, back: 1, role: 'sofa', seats: w => Math.max(2, Math.round((w - 36) / 62)), sizes: [[130, 85], [185, 85], [228, 95]] }),
  bed: K('bedroom', [120, 220, 170], [190, 230, 210], [30, 140, 100], { back: 1, role: 'bed', sizes: [[150, 210], [170, 210], [190, 210]] }),
  wardrobe: K('bedroom', [50, 400, 120], [40, 75, 60], [160, 280, 220], { use: 75, back: 1, tall: 1, role: 'wall', sizes: [[100, 60], [120, 60], [180, 60], [240, 60]] }),
  desk: K('work', [60, 220, 120], [45, 100, 80], [68, 80, 74], { use: 80, back: 1, role: 'desk', sizes: [[80, 60], [120, 80], [160, 80]] }),
  dining: K('dining', [60, 320, 120], [60, 140, 80], [68, 80, 75], { use: 60, role: 'table', sizes: [[80, 80], [120, 80], [160, 90]] }),
  tv: K('living', [60, 300, 160], [20, 65, 40], [30, 80, 48], { use: 40, back: 1, role: 'tv', sizes: [[120, 40], [160, 40], [200, 40]] }),
  armchair: K('living', [55, 120, 85], [55, 110, 85], [60, 115, 85], { use: 40, role: 'chair', seats: () => 1 }),
  other: K('small', [10, 500, 100], [10, 300, 50], [10, 280, 80], { role: 'free' }),
  corner: K('living', [180, 400, 260], [130, 300, 170], [60, 110, 83], { use: 40, back: 1, role: 'sofa', seats: w => Math.max(3, Math.round((w - 20) / 62) + 1) }),
  coffee: K('living', [40, 160, 105], [35, 110, 50], [25, 60, 40], { role: 'coffee' }),
  pouf: K('living', [30, 100, 48], [30, 100, 48], [25, 55, 42], { role: 'pouf', seats: () => 1 }),
  bookcase: K('living', [30, 320, 80], [20, 50, 30], [80, 280, 200], { use: 60, back: 1, tall: 1, role: 'wall' }),
  sideboard: K('living', [70, 260, 160], [30, 60, 45], [60, 120, 78], { use: 60, back: 1, role: 'wall' }),
  console: K('living', [50, 180, 110], [20, 50, 32], [65, 100, 80], { use: 45, back: 1, role: 'wall' }),
  round: K('dining', [60, 180, 100], [60, 180, 100], [68, 80, 75], { use: 60, role: 'table' }),
  chair: K('dining', [35, 65, 45], [35, 65, 45], [70, 110, 88], { role: 'seat', seats: () => 1 }),
  bench: K('dining', [70, 220, 130], [28, 55, 38], [38, 52, 45], { use: 40, back: 1, role: 'wall', seats: w => Math.floor(w / 60) }),
  single: K('bedroom', [70, 130, 100], [180, 225, 210], [30, 130, 95], { back: 1, role: 'bed', sizes: [[90, 200], [100, 210], [110, 210]] }),
  crib: K('bedroom', [55, 85, 66], [100, 155, 124], [75, 115, 90], { use: 60, back: 1, side: 1, role: 'wall' }),
  night: K('bedroom', [25, 70, 40], [25, 60, 40], [35, 75, 52], { role: 'night' }),
  dresser: K('bedroom', [50, 200, 75], [35, 60, 45], [65, 140, 85], { use: 75, back: 1, role: 'wall' }),
  mirror: K('bedroom', [35, 120, 60], [4, 50, 30], [120, 210, 170], { use: 60, back: 1, role: 'wall' }),
  shelf: K('work', [30, 140, 60], [25, 55, 40], [50, 160, 90], { use: 60, back: 1, role: 'wall' }),
  piano: K('work', [130, 165, 150], [45, 80, 60], [90, 140, 115], { use: 75, back: 1, role: 'wall' }),
  sink: K('kitchen', [50, 280, 120], [50, 75, 62], [80, 100, 90], { use: 80, back: 1, fixed: 1, role: 'wall' }),
  hob: K('kitchen', [45, 130, 60], [50, 75, 62], [80, 100, 90], { use: 80, back: 1, fixed: 1, role: 'wall' }),
  counter: K('kitchen', [25, 400, 120], [50, 75, 62], [80, 100, 90], { use: 80, back: 1, fixed: 1, role: 'wall' }),
  fridge: K('kitchen', [45, 110, 60], [50, 85, 66], [80, 210, 185], { use: 80, back: 1, tall: 1, role: 'wall' }),
  island: K('kitchen', [70, 260, 140], [50, 120, 80], [80, 100, 90], { use: 80, role: 'free' }),
  washer: K('kitchen', [40, 70, 60], [40, 70, 60], [75, 95, 85], { use: 75, back: 1, fixed: 1, role: 'wall' }),
  lamp: K('small', [20, 65, 38], [20, 65, 38], [100, 200, 155], { role: 'small' }),
  plant: K('small', [20, 100, 45], [20, 100, 45], [30, 240, 140], { role: 'small' }),
  rug: K('small', [50, 450, 230], [50, 450, 160], [1, 4, 1], { flat: 1, role: 'rug' }),
  shoes: K('small', [40, 180, 90], [15, 45, 28], [60, 210, 105], { use: 60, back: 1, role: 'wall' }),
  coat: K('small', [30, 140, 70], [5, 50, 30], [150, 210, 180], { use: 45, back: 1, role: 'wall' }),
  wc: K('bath', [33, 50, 38], [45, 80, 66], [70, 115, 80], { use: 60, back: 1, fixed: 1, role: 'wall' }),
  basin: K('bath', [35, 160, 70], [30, 65, 48], [75, 95, 85], { use: 60, back: 1, fixed: 1, role: 'wall' }),
  bath: K('bath', [130, 200, 170], [60, 100, 75], [45, 70, 58], { use: 60, back: 1, fixed: 1, role: 'wall' }),
  shower: K('bath', [65, 180, 90], [65, 130, 80], [180, 220, 200], { use: 60, back: 1, fixed: 1, role: 'wall' })
};
/* the eight pictures of screen 3, then what "other" opens */
export const PICK = ['sofa', 'bed', 'wardrobe', 'desk', 'dining', 'tv', 'armchair', 'other'];
export const GROUPS = ['living', 'dining', 'bedroom', 'work', 'kitchen', 'bath', 'small'];
export const TYPES = ['living', 'bedroom', 'kitchen', 'dining', 'office', 'kids', 'studio', 'hall', 'bath'];
export const OPEN = { door: { w: 80, h: 210, sill: 0 }, window: { w: 120, h: 120, sill: 90 }, balcony: { w: 160, h: 215, sill: 0 }, opening: { w: 90, h: 210, sill: 0 } };

let serial = 0;
export const newId = p => p + (++serial).toString(36) + Math.floor(Math.random() * 46656).toString(36);
export function make(kind, o) { const k = KINDS[kind] || KINDS.other; return Object.assign({ id: newId('i'), kind: KINDS[kind] ? kind : 'other', x: 0, y: 0, r: 0, w: k.w[2], d: k.d[2], h: k.h[2], lock: !!k.fixed }, k.role === 'table' ? { seats: 4 } : {}, o); }
export const role = it => (KINDS[it.kind] || KINDS.other).role;
export const flat = it => !!(KINDS[it.kind] || KINDS.other).flat;
export const seatsOf = it => { const k = KINDS[it.kind]; return k.role === 'table' ? (it.seats || 0) : k.seats ? k.seats(it.w) : 0; };
/* free depth in front: a wardrobe with sliding doors (slide: true) needs 60 instead of 75 */
export const useOf = it => it.slide ? 60 : (KINDS[it.kind] || KINDS.other).use;
/* below this a warning is red, between this and useOf it is orange */
export const leastOf = it => Math.min(60, Math.round(useOf(it) * 0.8));

/* the solid rectangles of a piece on the floor: one, or two for a corner sofa (flip: the long seat on the other side) */
export function arms(it) { return { m: Math.min(95, it.d * 0.6), c: Math.min(95, it.w * 0.42), s: it.flip ? -1 : 1 }; }
export function parts(it) {
  if (it.kind !== 'corner') return [{ x: it.x, y: it.y, w: it.w, d: it.d, r: it.r }];
  const { m, c, s } = arms(it), a = toWorld(it, 0, -it.d / 2 + m / 2), b = toWorld(it, s * (it.w / 2 - c / 2), m / 2);
  return [{ x: a[0], y: a[1], w: it.w, d: m, r: it.r }, { x: b[0], y: b[1], w: c, d: it.d - m, r: it.r }];
}
/* the sides of a table where people sit: f front, b back, r, l */
export function sides(it) {
  const n = it.seats === undefined ? 4 : it.seats; if (!n) return []; if (it.kind === 'round') return ['f', 'b', 'r', 'l'].slice(0, Math.max(1, Math.min(4, n)));
  const o = ['f']; if (n > 1) o.push('b'); if (n > 2 * Math.max(1, Math.floor(it.w / 55))) o.push('r', 'l'); return o;
}
/* chairs to draw around a table: place in the table's own axes and turn. They are not counted as obstacles. */
export function chairs(it) {
  const n = it.seats || 0, out = []; if (!n) return out;
  if (it.kind === 'round') { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; out.push({ x: Math.sin(a) * (it.w / 2 + 12), y: Math.cos(a) * (it.d / 2 + 12), r: 180 - a * 180 / Math.PI }); } return out; }
  const S = sides(it), e = S.length > 2 ? 1 : 0, L = Math.max(0, n - 2 * e), a = Math.ceil(L / 2), row = (c, y, r) => { for (let i = 0; i < c; i++) out.push({ x: it.w * ((i + 0.5) / c - 0.5), y, r }); };
  row(a, it.d / 2 + 12, 180); row(L - a, -it.d / 2 - 12, 0); if (e) out.push({ x: it.w / 2 + 12, y: 0, r: 90 }, { x: -it.w / 2 - 12, y: 0, r: 270 }); return out;
}
/* the floor in front of a piece that must stay free, as rectangles; u = depth (default: what it needs) */
export function zones(it, u = useOf(it)) {
  if (!u) return []; const R = (lx, ly, w, d) => { const c = toWorld(it, lx, ly); return { x: c[0], y: c[1], w, d, r: it.r }; };
  if (role(it) === 'table') return sides(it).map(s => s === 'f' ? R(0, it.d / 2 + u / 2, it.w, u) : s === 'b' ? R(0, -it.d / 2 - u / 2, it.w, u) : R((s === 'r' ? 1 : -1) * (it.w / 2 + u / 2), 0, u, it.d));
  if (it.kind === 'crib') return [R(it.w / 2 + u / 2, 0, u, it.d)];
  if (it.kind === 'corner') { const { m, c, s } = arms(it); return [R(-s * c / 2, -it.d / 2 + m + u / 2, it.w - c, u)]; }
  return [R(0, it.d / 2 + u / 2, it.kind === 'desk' ? Math.min(it.w, 100) : it.w, u)];
}
/* two pieces that may share floor: anything on a rug, a chair pushed under a table or desk */
export const mayShare = (a, b) => { const x = role(a), y = role(b); return x === 'rug' || y === 'rug' || x === 'seat' && (y === 'table' || y === 'desk') || y === 'seat' && (x === 'table' || x === 'desk'); };
/* a piece that may stand in the free floor of another: the low table before the sofa, chairs at the table, light things you push aside */
export const mayStandBefore = (it, b) => { const r = role(it), q = role(b); return q === 'rug' || q === 'seat' || q === 'pouf' || (r === 'sofa' || r === 'chair') && q === 'coffee'; };

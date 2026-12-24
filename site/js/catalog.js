/* What a room can contain. Sizes in cm as [min, max, usual].
   use  = free depth in front that the thing needs to be usable at all (body of another thing may not stand there)
   easy = comfortable depth in front
   back = belongs with its back to a wall; tall = blocks light and view; flat = can be walked on
   seats = people it seats; store = share of its volume that is storage; role = how the layout engine treats it */
import { toWorld } from './geom.js';
const K = (g, w, d, h, o) => Object.assign({ g, w, d, h, use: 0, easy: 0, weight: 1 }, o);
export const KINDS = {
  sofa: K('living', [130, 320, 210], [75, 115, 92], [65, 105, 80], { use: 38, easy: 45, back: 1, role: 'sofa', seats: w => Math.max(2, Math.round((w - 36) / 62)), weight: 3 }),
  corner: K('living', [200, 340, 260], [150, 260, 170], [65, 105, 80], { use: 0, easy: 40, back: 1, role: 'sofa', seats: w => Math.max(3, Math.round((w - 20) / 62) + 1), weight: 4 }),
  armchair: K('living', [60, 110, 78], [65, 105, 80], [65, 110, 80], { use: 35, easy: 45, role: 'chair', seats: () => 1, weight: 1 }),
  pouf: K('living', [35, 90, 48], [35, 90, 48], [30, 50, 42], { role: 'pouf', seats: () => 1, weight: 0 }),
  coffee: K('living', [45, 150, 100], [40, 100, 60], [30, 55, 38], { role: 'coffee', weight: 0 }),
  tv: K('living', [90, 260, 160], [30, 60, 40], [35, 70, 48], { use: 40, easy: 60, back: 1, role: 'tv', store: 0.6, weight: 2 }),
  bookcase: K('living', [40, 280, 100], [22, 45, 32], [120, 270, 200], { use: 50, easy: 70, back: 1, tall: 1, role: 'wall', store: 0.75, weight: 3 }),
  sideboard: K('living', [80, 240, 160], [35, 55, 45], [65, 110, 78], { use: 50, easy: 75, back: 1, role: 'wall', store: 0.8, weight: 2 }),
  console: K('living', [60, 160, 110], [25, 45, 32], [70, 95, 80], { use: 45, easy: 60, back: 1, role: 'wall', store: 0.1, weight: 1 }),
  dining: K('dining', [70, 280, 160], [70, 120, 90], [70, 78, 75], { role: 'table', seats: () => 0, weight: 2 }),
  round: K('dining', [70, 170, 110], [70, 170, 110], [70, 78, 75], { role: 'table', seats: () => 0, weight: 2 }),
  bench: K('dining', [80, 200, 130], [32, 50, 38], [42, 50, 45], { use: 35, easy: 45, role: 'wall', seats: w => Math.floor(w / 60), weight: 1 }),
  bed: K('bedroom', [120, 200, 160], [195, 225, 210], [40, 130, 105], { back: 1, role: 'bed', weight: 4 }),
  single: K('bedroom', [80, 119, 90], [195, 215, 205], [40, 120, 95], { back: 1, role: 'bed', weight: 3 }),
  crib: K('bedroom', [55, 80, 66], [110, 150, 124], [80, 110, 90], { use: 60, easy: 75, back: 1, side: 1, role: 'wall', weight: 1 }),
  night: K('bedroom', [30, 65, 45], [28, 50, 38], [40, 70, 52], { role: 'night', store: 0.5, weight: 0 }),
  wardrobe: K('bedroom', [80, 320, 180], [50, 70, 60], [180, 270, 220], { use: 70, easy: 90, back: 1, tall: 1, role: 'wall', store: 0.9, weight: 4 }),
  dresser: K('bedroom', [60, 180, 110], [40, 55, 48], [70, 120, 85], { use: 65, easy: 90, back: 1, role: 'wall', store: 0.85, weight: 2 }),
  mirror: K('bedroom', [40, 100, 60], [5, 45, 30], [140, 200, 170], { use: 60, easy: 90, back: 1, role: 'wall', weight: 0 }),
  desk: K('work', [80, 200, 120], [50, 90, 65], [70, 78, 74], { use: 75, easy: 95, role: 'desk', weight: 2 }),
  shelf: K('work', [40, 120, 60], [30, 50, 40], [60, 140, 90], { use: 45, easy: 70, back: 1, role: 'wall', store: 0.7, weight: 1 }),
  piano: K('work', [135, 160, 150], [50, 75, 60], [95, 135, 115], { use: 75, easy: 95, back: 1, role: 'wall', weight: 5 }),
  sink: K('kitchen', [60, 240, 120], [55, 70, 62], [82, 95, 90], { use: 80, easy: 107, back: 1, fixed: 1, role: 'wall', store: 0.5, weight: 5 }),
  hob: K('kitchen', [50, 120, 60], [55, 70, 62], [82, 95, 90], { use: 80, easy: 107, back: 1, fixed: 1, role: 'wall', store: 0, weight: 4 }),
  counter: K('kitchen', [30, 320, 120], [55, 70, 62], [82, 95, 90], { use: 80, easy: 107, back: 1, fixed: 1, role: 'wall', store: 0.8, weight: 5 }),
  fridge: K('kitchen', [50, 100, 60], [58, 80, 66], [85, 205, 185], { use: 80, easy: 107, back: 1, tall: 1, role: 'wall', weight: 4 }),
  island: K('kitchen', [80, 240, 140], [60, 110, 80], [85, 95, 90], { use: 80, easy: 107, role: 'free', store: 0.7, weight: 5 }),
  washer: K('kitchen', [45, 65, 60], [45, 65, 60], [80, 90, 85], { use: 75, easy: 90, back: 1, fixed: 1, role: 'wall', weight: 4 }),
  lamp: K('small', [22, 60, 38], [22, 60, 38], [110, 190, 155], { role: 'small', weight: 0 }),
  plant: K('small', [25, 90, 45], [25, 90, 45], [40, 230, 140], { role: 'plant', weight: 0 }),
  rug: K('small', [60, 400, 230], [60, 400, 160], [1, 3, 1], { flat: 1, role: 'rug', weight: 0 }),
  shoes: K('small', [50, 160, 90], [18, 40, 28], [80, 200, 105], { use: 55, easy: 75, back: 1, role: 'wall', store: 0.8, weight: 1 }),
  coat: K('small', [40, 120, 70], [5, 45, 30], [160, 200, 180], { use: 45, easy: 60, back: 1, role: 'wall', store: 0.3, weight: 0 }),
  wc: K('bath', [35, 45, 38], [50, 75, 66], [75, 110, 80], { use: 55, easy: 75, back: 1, fixed: 1, role: 'wall', weight: 5 }),
  basin: K('bath', [40, 140, 70], [35, 60, 48], [80, 90, 85], { use: 60, easy: 75, back: 1, fixed: 1, role: 'wall', store: 0.4, weight: 5 }),
  bath: K('bath', [140, 190, 170], [65, 90, 75], [50, 65, 58], { use: 0, easy: 60, back: 1, fixed: 1, role: 'wall', weight: 5 }),
  shower: K('bath', [70, 160, 90], [70, 120, 80], [190, 215, 200], { use: 55, easy: 75, back: 1, fixed: 1, role: 'wall', weight: 5 })
};
export const GROUPS = ['living', 'dining', 'bedroom', 'work', 'kitchen', 'bath', 'small'];
export const TYPES = { // room kinds, what usually stands in them, and the three goals the engine works on
  living: { goals: ['light', 'space', 'people'], pick: ['sofa', 'corner', 'armchair', 'coffee', 'tv', 'rug', 'dining', 'bookcase', 'sideboard', 'lamp', 'plant'] },
  bedroom: { goals: ['light', 'space', 'store'], pick: ['bed', 'single', 'night', 'wardrobe', 'dresser', 'desk', 'rug', 'mirror', 'lamp'] },
  kitchen: { goals: ['light', 'space', 'people'], pick: ['sink', 'hob', 'fridge', 'counter', 'dining', 'round', 'island'] },
  dining: { goals: ['light', 'space', 'people'], pick: ['dining', 'round', 'sideboard', 'bench', 'rug', 'lamp', 'plant'] },
  office: { goals: ['light', 'space', 'store'], pick: ['desk', 'shelf', 'bookcase', 'armchair', 'lamp', 'plant'] },
  kids: { goals: ['light', 'space', 'store'], pick: ['single', 'crib', 'desk', 'wardrobe', 'dresser', 'bookcase', 'rug', 'pouf'] },
  studio: { goals: ['light', 'space', 'people'], pick: ['bed', 'sofa', 'coffee', 'tv', 'dining', 'round', 'desk', 'wardrobe', 'rug'] },
  hall: { goals: ['light', 'space', 'store'], pick: ['shoes', 'coat', 'console', 'mirror', 'bench', 'rug'] },
  bath: { goals: ['light', 'space', 'store'], pick: ['wc', 'basin', 'bath', 'shower', 'washer', 'mirror'] }
};
export const FIXED = { radiator: { w: [40, 220, 100], h: [40, 200, 60], d: 12 }, socket: { w: [8, 8, 8], h: [8, 8, 8], d: 1 }, tvsocket: { w: [8, 8, 8], h: [8, 8, 8], d: 1 } };
let serial = 0;
export const newId = p => p + (++serial).toString(36) + Math.floor(Math.random() * 1296).toString(36);
export function make(kind, o = {}) { const k = KINDS[kind], it = Object.assign({ id: newId('i'), kind, w: k.w[2], d: k.d[2], h: k.h[2], x: 0, y: 0, r: 0 }, k.fixed ? { lock: true } : {}, kind === 'dining' ? { seats: 4 } : kind === 'round' ? { seats: 4 } : kind === 'tv' ? { inch: 50 } : {}, o); return it; }
export const seatsOf = it => { const k = KINDS[it.kind]; return k.role === 'table' ? (it.seats || 0) : k.seats ? k.seats(it.w) : 0; };
export const litres = it => { const k = KINDS[it.kind]; return k.store ? it.w * it.d * it.h * k.store / 1000 : 0; };

/* solid footprint rectangles in the room */
export function parts(it) {
  if (it.kind === 'corner') { const m = Math.min(95, it.d * 0.6), c = Math.min(95, it.w * 0.42), s = it.flip ? -1 : 1, a = toWorld(it, 0, -it.d / 2 + m / 2), b = toWorld(it, s * (it.w / 2 - c / 2), m / 2); return [{ x: a[0], y: a[1], w: it.w, d: m, r: it.r }, { x: b[0], y: b[1], w: c, d: it.d - m, r: it.r }]; }
  return [{ x: it.x, y: it.y, w: it.w, d: it.d, r: it.r }];
}
/* seats around a table: local position and turn of every chair */
export function chairs(it) {
  const n = it.seats || 0, out = []; if (!n) return out;
  if (it.kind === 'round') { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; out.push({ x: Math.sin(a) * (it.w / 2 + 12), y: Math.cos(a) * (it.w / 2 + 12), r: 180 - a * 180 / Math.PI }); } return out; }
  const side = Math.max(1, Math.floor(it.w / 58)); let left = n, ends = it.w >= 120 && n > 2 * Math.min(side, Math.ceil(n / 2)) ? Math.min(2, n - 2 * side) : 0; if (ends < 0) ends = 0; left -= ends; const a = Math.ceil(left / 2), b = left - a, put = (c, y, r) => { for (let i = 0; i < c; i++) out.push({ x: it.w * ((i + 0.5) / c - 0.5), y, r }); };
  put(a, it.d / 2 + 12, 180); put(b, -it.d / 2 - 12, 0); if (ends > 0) out.push({ x: it.w / 2 + 12, y: 0, r: 90 }); if (ends > 1) out.push({ x: -it.w / 2 - 12, y: 0, r: 270 }); return out;
}
/* free space the thing needs, as rectangles. depth: 'use' hard minimum, 'easy' comfortable */
export function zones(it, depth = 'use') {
  const k = KINDS[it.kind], u = k[depth], R = (lx, ly, w, d) => { const c = toWorld(it, lx, ly); return { x: c[0], y: c[1], w, d, r: it.r }; };
  if (k.role === 'table') { const z = depth === 'use' ? 62 : 81, C = chairs(it); if (it.kind === 'round') return it.seats ? [R(0, 0, it.w + 2 * z, it.d + 2 * z)] : []; const s = { f: 0, b: 0, r: 0, l: 0 }; for (const c of C) { if (c.y > it.d / 2) s.f = 1; else if (c.y < -it.d / 2) s.b = 1; else if (c.x > 0) s.r = 1; else s.l = 1; } const o = []; if (s.f) o.push(R(0, it.d / 2 + z / 2, it.w, z)); if (s.b) o.push(R(0, -it.d / 2 - z / 2, it.w, z)); if (s.r) o.push(R(it.w / 2 + z / 2, 0, z, it.d)); if (s.l) o.push(R(-it.w / 2 - z / 2, 0, z, it.d)); return o; }
  if (it.kind === 'crib') return [R(it.w / 2 + u / 2, 0, u, it.d)];
  if (it.kind === 'corner') { const m = Math.min(95, it.d * 0.6), c = Math.min(95, it.w * 0.42), s = it.flip ? -1 : 1, z = depth === 'use' ? 38 : 45; return [R(-s * c / 2, -it.d / 2 + m + z / 2, it.w - c, z)]; }
  if (it.kind === 'desk') return [R(0, it.d / 2 + u / 2, Math.min(it.w, 100), u)];
  return u ? [R(0, it.d / 2 + u / 2, it.w, u)] : [];
}

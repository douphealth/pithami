/* What can stand in a room. Sizes in cm as [smallest, largest, usual]; the usual ones come from audit/rivals-and-plan.md.
   use   = free depth the piece needs in front, so that a person can use it (fine from here on)
   back  = belongs with its back to a wall     tall = hides a window     flat = is walked on (rug)
   sizes = usual [w, d] to offer as buttons     role = how the engine treats it
   opens = has doors or drawers in front        hand = has a left and a right form (flip)      disc = round
   up    = height of its lower edge: hangs on the wall. sky = nobody bumps into it (curtain, ceiling lamp)
   open  = size when opened, along grow ('d' to the front, 'w' to both sides)
   aside = free floor needed on both sides, side = on one long side (right, or left with flip), gap = free in front, but nobody walks there
   as    = the nearest old kind: what an older Pithami draws when it gets this piece in a link      apart = comes in pieces, so the door is no trouble
   All usual sizes are what shops commonly sell, not a rule. Looked up: sofa bed 225 x 105 (bed 199 long) and 244 x 96 (bed 200 long), extending tables 120/180 x 80 and
   155/215 x 87 (IKEA FRIHETEN, VRETSTORP, EKEDALEN, INGATORP); American fridge 91 x 73 x 179 and dishwasher 60 wide, 82 to 85 high (retailers' lists); 60 free before a toilet
   (Wayfair and dimensions.com guides). A TV is worked out from its inches (16:9). Everything else here is our own estimate, and so are the free depths
   before ovens, barbecue, fire and treadmill: no source with a number was found for those. */
import { toWorld } from './geom.js';
const K = (g, w, d, h, o) => Object.assign({ g, w, d, h, use: 0 }, o);
export const KINDS = {
  sofa: K('living', [110, 400, 228], [70, 130, 95], [60, 110, 83], { use: 40, back: 1, role: 'sofa', seats: w => Math.max(2, Math.round((w - 36) / 62)), sizes: [[130, 85], [185, 85], [228, 95]] }),
  sofabed: K('living', [140, 300, 225], [80, 125, 100], [70, 110, 86], { use: 40, back: 1, role: 'sofa', seats: w => Math.max(2, Math.round((w - 36) / 62)), open: [130, 270, 220], grow: 'd', as: 'sofa' }),
  bed: K('bedroom', [120, 220, 170], [190, 230, 210], [30, 140, 100], { back: 1, role: 'bed', sizes: [[150, 210], [170, 210], [190, 210]] }),
  wardrobe: K('bedroom', [50, 400, 120], [40, 75, 60], [160, 280, 220], { use: 75, back: 1, tall: 1, opens: 1, role: 'wall', sizes: [[100, 60], [120, 60], [180, 60], [240, 60]] }),
  desk: K('work', [60, 220, 120], [45, 100, 80], [68, 80, 74], { use: 80, back: 1, role: 'desk', sizes: [[80, 60], [120, 80], [160, 80]] }),
  dining: K('dining', [60, 320, 120], [60, 140, 80], [68, 80, 75], { use: 60, role: 'table', sizes: [[80, 80], [120, 80], [160, 90]] }),
  tv: K('living', [60, 300, 160], [20, 65, 40], [30, 80, 48], { use: 40, back: 1, role: 'tv', sizes: [[120, 40], [160, 40], [200, 40]] }),
  armchair: K('living', [55, 120, 85], [55, 110, 85], [60, 115, 85], { use: 40, role: 'chair', seats: () => 1 }),
  recliner: K('living', [65, 110, 85], [75, 115, 92], [85, 120, 104], { use: 40, role: 'chair', seats: () => 1, open: [130, 200, 165], grow: 'd', as: 'armchair' }),
  other: K('small', [10, 500, 100], [10, 300, 50], [10, 280, 80], { role: 'free' }),
  corner: K('living', [180, 400, 260], [130, 300, 170], [60, 110, 83], { use: 40, back: 1, hand: 1, role: 'sofa', seats: w => Math.max(3, Math.round((w - 20) / 62) + 1), sizes: [[230, 150], [260, 170], [300, 200]] }),
  coffee: K('living', [40, 160, 105], [35, 110, 50], [25, 60, 40], { role: 'coffee' }),
  side: K('living', [30, 70, 45], [30, 70, 45], [38, 72, 55], { disc: 1, role: 'small', as: 'night' }),
  pouf: K('living', [30, 100, 48], [30, 100, 48], [25, 55, 42], { disc: 1, role: 'pouf', seats: () => 1 }),
  bookcase: K('living', [30, 320, 80], [20, 50, 30], [80, 280, 200], { use: 60, back: 1, tall: 1, role: 'wall' }),
  vitrine: K('living', [40, 160, 80], [28, 50, 38], [120, 220, 190], { use: 60, back: 1, tall: 1, opens: 1, role: 'wall', as: 'bookcase' }),
  wallshelf: K('living', [30, 240, 90], [12, 40, 24], [3, 80, 4], { up: 150, back: 1, fixed: 1, role: 'wall', as: 'other' }),
  walltv: K('living', [50, 230, 123], [4, 20, 7], [30, 135, 71], { up: 95, back: 1, fixed: 1, role: 'tv', as: 'tv' }),
  sideboard: K('living', [70, 260, 160], [30, 60, 45], [60, 120, 78], { use: 60, back: 1, opens: 1, role: 'wall' }),
  console: K('living', [50, 180, 110], [20, 50, 32], [65, 100, 80], { use: 45, back: 1, role: 'wall' }),
  fireplace: K('living', [60, 220, 120], [15, 90, 40], [60, 150, 110], { use: 100, back: 1, fixed: 1, role: 'wall', as: 'sideboard' }),
  stove: K('living', [35, 90, 50], [35, 80, 50], [60, 145, 100], { use: 100, back: 1, fixed: 1, role: 'wall', as: 'other' }),
  radiator: K('living', [30, 260, 100], [4, 24, 10], [20, 220, 60], { gap: 15, back: 1, fixed: 1, role: 'wall', as: 'other' }),
  aircon: K('living', [60, 120, 85], [14, 32, 22], [20, 42, 30], { up: 215, sky: 1, flat: 1, back: 1, fixed: 1, role: 'rug', as: 'other' }),
  speaker: K('living', [12, 50, 22], [12, 50, 30], [20, 150, 95], { role: 'small', as: 'lamp' }),
  round: K('dining', [60, 180, 100], [60, 180, 100], [68, 80, 75], { use: 60, disc: 1, role: 'table' }),
  oval: K('dining', [100, 280, 160], [70, 130, 95], [68, 80, 75], { use: 60, role: 'table', apart: 1, sizes: [[140, 85], [160, 95], [200, 105]], as: 'dining' }),
  extend: K('dining', [70, 260, 120], [60, 120, 80], [68, 80, 75], { use: 60, role: 'table', sizes: [[120, 80], [155, 87], [180, 90]], open: [80, 420, 60], grow: 'w', apart: 1, as: 'dining' }),
  bar: K('dining', [50, 220, 120], [35, 100, 60], [85, 115, 105], { use: 60, apart: 1, role: 'table', as: 'dining' }),
  stool: K('dining', [28, 55, 40], [28, 55, 40], [55, 90, 75], { disc: 1, role: 'seat', seats: () => 1, as: 'chair' }),
  chair: K('dining', [35, 65, 45], [35, 65, 45], [70, 110, 88], { role: 'seat', seats: () => 1 }),
  bench: K('dining', [70, 220, 130], [28, 55, 38], [38, 52, 45], { use: 40, back: 1, role: 'wall', seats: w => Math.floor(w / 60) }),
  single: K('bedroom', [70, 130, 100], [180, 225, 210], [30, 130, 95], { back: 1, role: 'bed', sizes: [[90, 200], [100, 210], [110, 210]] }),
  bunk: K('bedroom', [80, 165, 98], [170, 225, 208], [130, 200, 162], { back: 1, apart: 1, role: 'bed', as: 'single' }),
  kidbed: K('bedroom', [60, 105, 78], [125, 205, 168], [40, 115, 68], { back: 1, apart: 1, role: 'bed', as: 'single' }),
  crib: K('bedroom', [55, 85, 66], [100, 155, 124], [75, 115, 90], { use: 60, back: 1, side: 1, role: 'wall' }),
  night: K('bedroom', [25, 70, 40], [25, 60, 40], [35, 75, 52], { role: 'night' }),
  vanity: K('bedroom', [60, 160, 90], [35, 60, 45], [100, 180, 138], { use: 70, back: 1, role: 'desk', as: 'desk' }),
  clothesrail: K('bedroom', [60, 180, 100], [35, 65, 45], [130, 200, 160], { use: 60, back: 1, apart: 1, role: 'wall', as: 'coat' }),
  dresser: K('bedroom', [50, 200, 75], [35, 60, 45], [65, 140, 85], { use: 75, back: 1, opens: 1, role: 'wall' }),
  mirror: K('bedroom', [35, 120, 60], [4, 50, 30], [120, 210, 170], { use: 60, back: 1, role: 'wall' }),
  standing: K('work', [80, 220, 140], [55, 100, 75], [65, 130, 110], { use: 80, back: 1, apart: 1, role: 'desk', sizes: [[120, 70], [140, 75], [160, 80]], as: 'desk' }),
  cornerdesk: K('work', [110, 280, 160], [90, 240, 130], [68, 80, 74], { use: 80, back: 1, hand: 1, apart: 1, role: 'desk', sizes: [[140, 110], [160, 130], [180, 160]], as: 'desk' }),
  office: K('work', [45, 80, 62], [45, 80, 62], [80, 140, 112], { role: 'seat', seats: () => 1, as: 'chair' }),
  filing: K('work', [30, 60, 42], [40, 75, 55], [45, 110, 58], { use: 50, back: 1, opens: 1, role: 'wall', as: 'night' }),
  shelf: K('work', [30, 140, 60], [25, 55, 40], [50, 160, 90], { use: 60, back: 1, role: 'wall' }),
  piano: K('work', [130, 165, 150], [45, 80, 60], [90, 140, 115], { use: 75, back: 1, role: 'wall' }),
  sink: K('kitchen', [50, 280, 120], [50, 75, 62], [80, 100, 90], { use: 80, back: 1, fixed: 1, role: 'wall' }),
  hob: K('kitchen', [45, 130, 60], [50, 75, 62], [80, 100, 90], { use: 80, back: 1, fixed: 1, opens: 1, role: 'wall' }),
  oven: K('kitchen', [45, 75, 60], [55, 72, 60], [120, 250, 212], { use: 90, back: 1, tall: 1, fixed: 1, opens: 1, role: 'wall', as: 'fridge' }),
  dishwasher: K('kitchen', [44, 65, 60], [50, 66, 60], [78, 92, 85], { use: 90, back: 1, fixed: 1, opens: 1, role: 'wall', as: 'washer' }),
  usfridge: K('kitchen', [80, 125, 91], [60, 95, 73], [160, 200, 179], { use: 90, back: 1, tall: 1, opens: 1, role: 'wall', as: 'fridge' }),
  wallunit: K('kitchen', [30, 400, 120], [26, 45, 35], [30, 115, 70], { up: 145, back: 1, fixed: 1, role: 'wall', as: 'other' }),
  counter: K('kitchen', [25, 400, 120], [50, 75, 62], [80, 100, 90], { use: 80, back: 1, fixed: 1, role: 'wall' }),
  fridge: K('kitchen', [45, 110, 60], [50, 85, 66], [80, 210, 185], { use: 80, back: 1, tall: 1, opens: 1, role: 'wall' }),
  island: K('kitchen', [70, 260, 140], [50, 120, 80], [80, 100, 90], { use: 80, role: 'free' }),
  washer: K('bath', [40, 70, 60], [40, 70, 60], [75, 95, 85], { use: 75, back: 1, fixed: 1, opens: 1, role: 'wall' }),
  dryer: K('bath', [40, 70, 60], [40, 70, 60], [75, 95, 85], { use: 75, back: 1, fixed: 1, opens: 1, role: 'wall', as: 'washer' }),
  lamp: K('small', [20, 65, 38], [20, 65, 38], [100, 200, 155], { disc: 1, role: 'small' }),
  pendant: K('small', [12, 160, 45], [12, 160, 45], [10, 150, 80], { up: 190, sky: 1, flat: 1, fixed: 1, disc: 1, role: 'rug', as: 'lamp' }),
  curtain: K('small', [40, 700, 180], [5, 28, 12], [50, 350, 240], { up: 0, sky: 1, flat: 1, back: 1, fixed: 1, role: 'small', as: 'other' }),
  plant: K('small', [14, 130, 45], [14, 130, 45], [15, 260, 140], { disc: 1, role: 'small' }),
  xmas: K('small', [30, 220, 100], [30, 220, 100], [40, 300, 190], { disc: 1, role: 'small', as: 'plant' }),
  thing: K('small', [10, 400, 60], [10, 300, 50], [10, 300, 100], { role: 'free', as: 'other' }),
  rug: K('small', [50, 450, 230], [50, 450, 160], [1, 4, 1], { flat: 1, role: 'rug' }),
  roundrug: K('small', [50, 450, 200], [50, 450, 200], [1, 4, 1], { flat: 1, disc: 1, role: 'rug', as: 'rug' }),
  changer: K('play', [50, 120, 75], [45, 85, 55], [75, 115, 95], { use: 75, back: 1, role: 'wall', as: 'dresser' }),
  highchair: K('play', [38, 70, 55], [40, 75, 58], [65, 115, 98], { role: 'seat', seats: () => 1, as: 'chair' }),
  toybox: K('play', [40, 140, 80], [28, 65, 42], [28, 75, 48], { use: 45, back: 1, opens: 1, role: 'wall', as: 'other' }),
  mat: K('play', [45, 130, 60], [140, 230, 180], [1, 4, 1], { aside: 30, role: 'seat', as: 'rug' }),
  bike: K('play', [40, 80, 55], [75, 160, 110], [90, 170, 130], { side: 60, back: 1, role: 'free', as: 'other' }),
  treadmill: K('play', [55, 105, 80], [110, 230, 175], [15, 175, 135], { use: 100, aside: 40, back: 1, apart: 1, role: 'free', as: 'other' }),
  hallunit: K('hall', [50, 220, 100], [22, 55, 38], [150, 225, 195], { use: 60, back: 1, tall: 1, opens: 1, apart: 1, role: 'wall', as: 'coat' }),
  pram: K('hall', [42, 80, 60], [65, 135, 100], [75, 125, 105], { role: 'free', as: 'other' }),
  bicycle: K('hall', [110, 205, 178], [30, 80, 58], [70, 130, 105], { back: 1, role: 'free', as: 'other' }),
  bistro: K('out', [45, 100, 60], [45, 100, 60], [65, 80, 72], { use: 60, disc: 1, seat: 2, role: 'table', as: 'round' }),
  lounger: K('out', [50, 90, 68], [140, 215, 195], [20, 115, 45], { side: 60, back: 1, role: 'free', as: 'other' }),
  parasol: K('out', [120, 450, 270], [120, 450, 270], [180, 320, 245], { disc: 1, post: 50, apart: 1, role: 'small', as: 'lamp' }),
  planter: K('out', [25, 250, 80], [14, 70, 28], [15, 110, 45], { back: 1, role: 'wall', as: 'bench' }),
  bbq: K('out', [45, 200, 115], [38, 80, 60], [75, 135, 108], { use: 90, back: 1, role: 'wall', as: 'sideboard' }),
  rack: K('out', [40, 240, 180], [35, 95, 55], [70, 210, 100], { apart: 1, role: 'free', as: 'other' }),
  shoes: K('hall', [40, 180, 90], [15, 45, 28], [60, 210, 105], { use: 60, back: 1, opens: 1, role: 'wall' }),
  coat: K('hall', [30, 140, 70], [5, 50, 30], [150, 210, 180], { use: 45, back: 1, role: 'wall' }),
  wc: K('bath', [33, 50, 38], [45, 80, 66], [70, 115, 80], { use: 60, back: 1, fixed: 1, role: 'wall' }),
  basin: K('bath', [35, 160, 70], [30, 65, 48], [75, 95, 85], { use: 60, back: 1, fixed: 1, role: 'wall' }),
  doublebasin: K('bath', [95, 220, 120], [38, 65, 48], [75, 95, 85], { use: 70, back: 1, fixed: 1, role: 'wall', as: 'basin' }),
  bidet: K('bath', [32, 46, 37], [44, 72, 56], [32, 46, 40], { use: 60, back: 1, fixed: 1, role: 'wall', as: 'wc' }),
  towelrail: K('bath', [28, 100, 50], [5, 22, 10], [30, 190, 120], { up: 60, back: 1, fixed: 1, role: 'wall', as: 'other' }),
  bath: K('bath', [130, 200, 170], [60, 100, 75], [45, 70, 58], { use: 60, back: 1, fixed: 1, role: 'wall' }),
  cornerbath: K('bath', [100, 180, 140], [90, 180, 140], [45, 75, 58], { use: 60, back: 1, fixed: 1, hand: 1, role: 'wall', as: 'bath' }),
  shower: K('bath', [65, 180, 90], [65, 130, 90], [180, 220, 200], { use: 60, back: 1, fixed: 1, role: 'wall', sizes: [[80, 80], [90, 90], [120, 80]] })
};
/* the numbers of the newer kinds in a link: only ever add at the end */
['sofabed', 'recliner', 'side', 'vitrine', 'wallshelf', 'walltv', 'fireplace', 'stove', 'radiator', 'aircon', 'speaker', 'oval', 'extend', 'bar', 'stool', 'bunk', 'kidbed', 'vanity', 'clothesrail', 'standing', 'cornerdesk', 'office', 'filing', 'oven', 'dishwasher', 'usfridge', 'wallunit', 'dryer', 'pendant', 'curtain', 'roundrug', 'changer', 'highchair', 'toybox', 'mat', 'bike', 'treadmill', 'hallunit', 'pram', 'bicycle', 'bistro', 'lounger', 'parasol', 'planter', 'bbq', 'rack', 'doublebasin', 'bidet', 'towelrail', 'cornerbath', 'xmas', 'thing'].forEach((k, i) => { KINDS[k].n = i + 1; });
/* the eight pictures of screen 3, then what "other" opens */
export const PICK = ['sofa', 'bed', 'wardrobe', 'desk', 'dining', 'tv', 'armchair', 'other'];
export const GROUPS = ['living', 'dining', 'bedroom', 'work', 'kitchen', 'bath', 'small', 'play', 'hall', 'out'];
export const TYPES = ['living', 'bedroom', 'kitchen', 'dining', 'office', 'kids', 'studio', 'hall', 'bath'];
export const OPEN = { door: { w: 80, h: 210, sill: 0 }, window: { w: 120, h: 120, sill: 90 }, balcony: { w: 160, h: 215, sill: 0 }, opening: { w: 90, h: 210, sill: 0 } };

let serial = 0;
export const newId = p => p + (++serial).toString(36) + Math.floor(Math.random() * 46656).toString(36);
export function make(kind, o) { const k = KINDS[kind] || KINDS.other; return Object.assign({ id: newId('i'), kind: KINDS[kind] ? kind : 'other', x: 0, y: 0, r: 0, w: k.w[2], d: k.d[2], h: k.h[2], lock: !!k.fixed }, k.role === 'table' ? { seats: k.seat || 4 } : {}, o); }
const of = it => KINDS[it.kind] || KINDS.other;
export const role = it => (KINDS[it.kind] || KINDS.other).role;
export const flat = it => !!(KINDS[it.kind] || KINDS.other).flat;
export const seatsOf = it => { const k = KINDS[it.kind]; return k.role === 'table' ? (it.seats || 0) : k.seats ? k.seats(it.w) : 0; };
/* the size of a piece when it is opened: a sofa bed to the front, a table to both sides. 0 = it does not open */
export const openOf = it => { const k = of(it); return !k.open ? 0 : k.grow === 'w' ? Math.max(it.w, it.open || it.w + k.open[2]) : Math.max(it.d, it.open || k.open[2]); };
/* the height of the lower edge of what hangs on a wall or from the ceiling */
export const upOf = it => typeof it.up === 'number' ? it.up : of(it).up || 0;
/* free depth in front: a wardrobe with sliding doors (slide: true) needs 60 instead of 75, a sofa bed the length of its bed */
export const useOf = it => { const k = of(it); return it.slide ? 60 : k.grow === 'd' ? Math.max(k.use, openOf(it) - it.d) : k.use; };
/* below this a warning is red, between this and useOf it is orange. A bed that cannot be pulled out is no bed: red at once */
export const leastOf = it => of(it).grow === 'd' ? useOf(it) : Math.min(60, Math.round(useOf(it) * 0.8));

/* the solid rectangles of a piece on the floor: one, or two for a corner sofa (flip: the long seat on the other side) */
export const bent = it => it.kind === 'corner' || it.kind === 'cornerdesk';
export function arms(it) { const k = it.kind === 'cornerdesk' ? 65 : 95; return { m: Math.min(k, it.d * 0.6), c: Math.min(k, it.w * 0.42), s: it.flip ? -1 : 1 }; }
export function parts(it) {
  const p = of(it).post; if (!bent(it)) return [{ x: it.x, y: it.y, w: p || it.w, d: p || it.d, r: it.r }];
  const { m, c, s } = arms(it), a = toWorld(it, 0, -it.d / 2 + m / 2), b = toWorld(it, s * (it.w / 2 - c / 2), m / 2);
  return [{ x: a[0], y: a[1], w: it.w, d: m, r: it.r }, { x: b[0], y: b[1], w: c, d: it.d - m, r: it.r }];
}
/* the sides of a table where people sit: f front, b back, r, l */
export function sides(it) {
  const n = it.seats === undefined ? 4 : it.seats; if (!n) return []; if (of(it).disc) return ['f', 'b', 'r', 'l'].slice(0, Math.max(1, Math.min(4, n)));
  const o = ['f']; if (n > 1) o.push('b'); if (n > 2 * Math.max(1, Math.floor(it.w / 55))) o.push('r', 'l'); return o;
}
/* chairs to draw around a table: place in the table's own axes and turn. They are not counted as obstacles. */
export function chairs(it) {
  const n = it.seats || 0, out = []; if (!n || of(it).role !== 'table') return out; const g = it.kind === 'bar' ? 8 : 12, y = x => it.kind === 'oval' ? it.d / 2 * Math.sqrt(Math.max(0, 1 - (2 * x / it.w) ** 2)) + g : it.d / 2 + g;
  if (of(it).disc) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; out.push({ x: Math.sin(a) * (it.w / 2 + 12), y: Math.cos(a) * (it.d / 2 + 12), r: 180 - a * 180 / Math.PI }); } return out; }
  const S = sides(it), e = S.length > 2 ? 1 : 0, L = Math.max(0, n - 2 * e), a = Math.ceil(L / 2), row = (c, s, r) => { for (let i = 0; i < c; i++) { const x = it.w * ((i + 0.5) / c - 0.5) * (it.kind === 'oval' ? 0.8 : 1); out.push({ x, y: s * y(x), r }); } };
  row(a, 1, 180); row(L - a, -1, 0); if (e) out.push({ x: it.w / 2 + 12, y: 0, r: 90 }, { x: -it.w / 2 - 12, y: 0, r: 270 }); return out;
}
/* the floor in front of a piece that must stay free, as rectangles; u = depth (default: what it needs).
   A rectangle with f has its own rules: f = the way it is measured, need = its depth, half = half its width, hard = without it the piece does not open, side = it lies beside the piece */
export function zones(it, u = useOf(it)) {
  const k = of(it), S = [], F = (s, need, hard, q = it) => { const t = s === 'f' || s === 'b', g = s === 'f' || s === 'r' ? 1 : -1, c = toWorld(it, t ? 0 : g * (q.w + need) / 2, t ? g * (q.d + need) / 2 : 0); return { x: c[0], y: c[1], w: t ? q.w : need, d: t ? need : q.d, r: it.r, f: it.r + { f: 0, b: 180, r: 270, l: 90 }[s], need, half: (t ? q.w : q.d) / 2, hard, side: !t }; };
  if (k.aside) S.push(F('r', k.aside), F('l', k.aside)); if (k.side > 1) S.push(F(it.flip ? 'l' : 'r', k.side)); if (k.gap) S.push(F('f', k.gap));
  if (k.grow === 'w' && u) { const v = openOf(it), e = (v - it.w) / 2; return sides(it).map(s => F(s, u, false, { w: v, d: it.d })).concat(e > 0.5 ? [F('r', e, true), F('l', e, true)] : []); }
  if (!u) return S; if (S.length) return S.concat(F('f', u)); if (k.grow === 'd') return [F('f', u, u > k.use)]; const R = (lx, ly, w, d) => { const c = toWorld(it, lx, ly); return { x: c[0], y: c[1], w, d, r: it.r }; };
  if (role(it) === 'table') return sides(it).map(s => s === 'f' ? R(0, it.d / 2 + u / 2, it.w, u) : s === 'b' ? R(0, -it.d / 2 - u / 2, it.w, u) : R((s === 'r' ? 1 : -1) * (it.w / 2 + u / 2), 0, u, it.d));
  if (it.kind === 'crib') return [R(it.w / 2 + u / 2, 0, u, it.d)];
  if (it.kind === 'corner') { const { m, c, s } = arms(it); return [R(-s * c / 2, -it.d / 2 + m + u / 2, it.w - c, u)]; }
  if (bent(it)) { const { m, c, s } = arms(it), w = Math.min(it.w - c, 100), q = R(s * (it.w / 2 - c - w / 2), -it.d / 2 + m + u / 2, w, u); return [{ ...q, f: it.r, need: u, half: w / 2 }]; }
  return [R(0, it.d / 2 + u / 2, k.role === 'desk' ? Math.min(it.w, 100) : it.w, u)];
}
const above = (a, b) => { const u = upOf(a); return u > 0 && u >= upOf(b) + (b.h || 0) - 0.5; };
/* two pieces that may share floor: anything on a rug, a chair pushed under a table or desk, a shelf high enough above something */
export const mayShare = (a, b) => { const x = a.kind === 'mat' ? '' : role(a), y = b.kind === 'mat' ? '' : role(b); return x === 'rug' || y === 'rug' || of(a).sky || of(b).sky || above(a, b) || above(b, a) || x === 'seat' && (y === 'table' || y === 'desk') || y === 'seat' && (x === 'table' || x === 'desk'); };
/* a piece that may stand in the free floor of another: the low table before the sofa, chairs at the table, light things you push aside */
export const mayStandBefore = (it, b) => { const r = role(it), q = role(b); return q === 'rug' || q === 'seat' || q === 'pouf' || (r === 'sofa' || r === 'chair') && q === 'coffee'; };

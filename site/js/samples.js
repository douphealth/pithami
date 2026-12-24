/* Example rooms. The first one is what people see when they open the app. */
import { make } from './catalog.js';
const it = (kind, id, x, y, r, o = {}) => ({ ...make(kind), id, x, y, r, ...o });
export function sampleLiving() {
  return { id: 'demo', name: '', type: 'living', demo: 1, h: 275, north: 135, needs: 'std', floor: 'oak', poly: [[0, 0], [560, 0], [560, 410], [0, 410]],
    openings: [{ id: 'd1', kind: 'door', wall: 3, at: 36, w: 86, h: 212, sill: 0, hinge: 'b', swing: 'in', main: 1 }, { id: 'b1', kind: 'balcony', wall: 1, at: 95, w: 190, h: 222, sill: 0, hinge: 'a', swing: 'slide' }, { id: 'w1', kind: 'window', wall: 0, at: 340, w: 120, h: 125, sill: 92, hinge: 'a', swing: 'in' }],
    fixed: [{ id: 'r1', kind: 'radiator', wall: 0, at: 350, w: 100, h: 60 }, { id: 's1', kind: 'tvsocket', wall: 2, at: 250, w: 8, h: 8 }, { id: 's2', kind: 'socket', wall: 3, at: 330, w: 8, h: 8 }, { id: 's3', kind: 'socket', wall: 2, at: 60, w: 8, h: 8 }],
    items: [it('sofa', 'sofa', 425, 205, 90, { w: 215, d: 94, h: 80 }), it('coffee', 'coffee', 315, 208, 90, { w: 100, d: 58 }), it('tv', 'tv', 22, 170, 270, { w: 150, d: 40, inch: 50 }), it('armchair', 'arm', 330, 355, 180, { w: 76, d: 80 }), it('dining', 'dining', 172, 98, 0, { w: 140, d: 84, seats: 4 }), it('bookcase', 'books', 500, 21, 0, { w: 110, d: 34, h: 205 }), it('desk', 'desk', 175, 377, 180, { w: 110, d: 60 }), it('lamp', 'lamp', 530, 330, 90, { w: 36, d: 36 }), it('plant', 'plant', 258, 32, 0, { w: 42, d: 42, h: 150 }), it('rug', 'rug', 300, 205, 90, { w: 230, d: 160 })] };
}
export function sampleBedroom() {
  return { id: 'bed1', name: '', type: 'bedroom', demo: 1, h: 270, north: 90, needs: 'std', floor: 'walnut', poly: [[0, 0], [420, 0], [420, 340], [0, 340]],
    openings: [{ id: 'd1', kind: 'door', wall: 2, at: 310, w: 80, h: 210, sill: 0, hinge: 'b', swing: 'in', main: 1 }, { id: 'w1', kind: 'window', wall: 0, at: 150, w: 140, h: 130, sill: 90, hinge: 'a', swing: 'in' }], fixed: [{ id: 'r1', kind: 'radiator', wall: 0, at: 160, w: 110, h: 60 }, { id: 's1', kind: 'socket', wall: 1, at: 170, w: 8, h: 8 }],
    items: [it('bed', 'bed', 220, 106, 0, { w: 165 }), it('night', 'n1', 110, 20, 0), it('night', 'n2', 330, 20, 0), it('wardrobe', 'ward', 388, 200, 90, { w: 200, d: 60 }), it('dresser', 'dres', 25, 120, 270, { w: 110 }), it('rug', 'rug', 220, 220, 0, { w: 230, d: 160 })] };
}
export function sampleKitchen() {
  return { id: 'kit1', name: '', type: 'kitchen', demo: 1, h: 270, north: 0, needs: 'std', floor: 'tile', poly: [[0, 0], [360, 0], [360, 320], [0, 320]],
    openings: [{ id: 'd1', kind: 'door', wall: 2, at: 30, w: 80, h: 210, sill: 0, hinge: 'a', swing: 'in', main: 1 }, { id: 'w1', kind: 'window', wall: 0, at: 90, w: 110, h: 110, sill: 105, hinge: 'a', swing: 'in' }], fixed: [],
    items: [it('sink', 'sink', 145, 31, 0, { w: 120 }), it('hob', 'hob', 235, 31, 0), it('counter', 'c1', 42, 31, 0, { w: 84 }), it('fridge', 'fr', 327, 100, 90), it('dining', 'din', 130, 210, 0, { w: 120, d: 75, seats: 4 })] };
}

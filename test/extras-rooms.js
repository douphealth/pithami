/* Made-up rooms whose numbers we know. */
const rect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
export const living = {
  v: 2, id: 'r1', name: 'Living', type: 'living', poly: rect(420, 340), h: 270, floor: 'oak', style: 'warm', fixed: [],
  openings: [{ id: 'o1', kind: 'window', wall: 1, at: 95, w: 150, h: 135, sill: 88 }, { id: 'o2', kind: 'door', wall: 2, at: 310, w: 85, h: 208, sill: 0, hinge: 'a', swing: 'in' }],
  items: [{ id: 'rug', kind: 'rug', x: 205, y: 165, r: 0, w: 230, d: 160, h: 1 }, { id: 'sofa', kind: 'sofa', x: 190, y: 48, r: 0, w: 228, d: 95, h: 80 }, { id: 'coffee', kind: 'coffee', x: 190, y: 165, r: 0, w: 105, d: 50, h: 38 }, { id: 'tv', kind: 'tv', x: 185, y: 319, r: 180, w: 160, d: 40, h: 48 }, { id: 'arm', kind: 'armchair', x: 346, y: 246, r: 135, w: 85, d: 85, h: 80 }, { id: 'books', kind: 'bookcase', x: 17, y: 190, r: 270, w: 100, d: 32, h: 200 }, { id: 'plant', kind: 'plant', x: 380, y: 42, r: 0, w: 50, d: 50, h: 150 }, { id: 'lamp', kind: 'lamp', x: 40, y: 40, r: 0, w: 38, d: 38, h: 155 }]
};
/* before, and what the engine proposes for it: walking space from 33 to 110 cm, six moves in a possible order */
export const before = { ...living, id: 'r2', items: [{ id: 'rug', kind: 'rug', x: 210, y: 180, r: 0, w: 230, d: 160, h: 1 }, { id: 'sofa', kind: 'sofa', x: 235, y: 285, r: 180, w: 200, d: 92, h: 80 }, { id: 'coffee', kind: 'coffee', x: 205, y: 180, r: 0, w: 105, d: 50, h: 38 }, { id: 'tv', kind: 'tv', x: 200, y: 21, r: 0, w: 160, d: 40, h: 48 }, { id: 'arm', kind: 'armchair', x: 75, y: 205, r: 270, w: 85, d: 85, h: 80 }, { id: 'books', kind: 'bookcase', x: 50, y: 17, r: 0, w: 90, d: 32, h: 200 }, { id: 'plant', kind: 'plant', x: 385, y: 35, r: 0, w: 50, d: 50, h: 150 }], openings: [living.openings[0], { id: 'o2', kind: 'door', wall: 3, at: 20, w: 85, h: 208, sill: 0, hinge: 'a', swing: 'in' }] };
const to = { sofa: [210, 294, 180], arm: [376.5, 205.5, 90], coffee: [210, 181, 180], plant: [392, 276, 90], books: [375, 16, 0], rug: [210, 181, 180] }, spot = i => ({ x: i.x, y: i.y, r: i.r });
export const after = { ...before, items: before.items.map(i => (to[i.id] ? { ...i, x: to[i.id][0], y: to[i.id][1], r: to[i.id][2] } : i)) };
export const moves = Object.keys(to).map(id => ({ id, from: spot(before.items.find(i => i.id === id)), to: spot(after.items.find(i => i.id === id)) }));
export const gain = { key: 'pass', from: 33, to: 110 };
export const bedroom = {
  v: 2, id: 'r3', name: 'Bedroom', type: 'bedroom', poly: [[0, 0], [380, 0], [380, 230], [260, 230], [260, 420], [0, 420]], h: 262, floor: 'herring', style: 'olive', fixed: [],
  openings: [{ id: 'o1', kind: 'balcony', wall: 0, at: 215, w: 140, h: 215, sill: 0 }, { id: 'o2', kind: 'door', wall: 4, at: 150, w: 80, h: 205, sill: 0, hinge: 'b', swing: 'in' }],
  items: [{ id: 'bed', kind: 'bed', x: 108, y: 150, r: 270, w: 170, d: 210, h: 105 }, { id: 'n1', kind: 'night', x: 21, y: 40, r: 270, w: 45, d: 38, h: 52 }, { id: 'n2', kind: 'night', x: 21, y: 262, r: 270, w: 45, d: 38, h: 52 }, { id: 'ward', kind: 'wardrobe', x: 346, y: 125, r: 90, w: 180, d: 60, h: 220 }, { id: 'dress', kind: 'dresser', x: 236, y: 330, r: 90, w: 110, d: 48, h: 85 }]
};

/* Made-up rooms for the tests of the look: a study, a bath without a window, a large room with corners and 30 pieces, a crooked room. */
const rect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]], P = (id, kind, x, y, r, w, d, h, o) => ({ id, kind, x, y, r, w, d, h, ...o });
export const study = {
  v: 2, id: 's1', name: 'Study', type: 'work', poly: rect(300, 280), h: 265, floor: 'birch', style: 'sea', fixed: [{ id: 'f1', kind: 'radiator', wall: 0, at: 110, w: 100, d: 12, h: 60 }],
  openings: [{ id: 'o1', kind: 'window', wall: 0, at: 90, w: 140, h: 130, sill: 90 }, { id: 'o2', kind: 'door', wall: 2, at: 30, w: 80, h: 205, sill: 0, hinge: 'a', swing: 'in' }],
  items: [P('desk', 'desk', 255, 120, 90, 140, 70, 74), P('shelf', 'bookcase', 20, 90, 270, 120, 32, 200), P('bed', 'single', 60, 215, 270, 90, 110, 45), P('rug', 'rug', 160, 150, 0, 130, 90, 1), P('plant', 'plant', 270, 25, 0, 40, 40, 110)]
};
study.items[2] = P('pouf', 'pouf', 120, 215, 0, 48, 48, 42);
export const bath = {
  v: 2, id: 's2', name: 'Bath', type: 'bath', poly: rect(210, 180), h: 250, floor: 'tile', style: 'chalk', fixed: [],
  openings: [{ id: 'o1', kind: 'door', wall: 2, at: 110, w: 75, h: 205, sill: 0, hinge: 'a', swing: 'in' }],
  items: [P('sink', 'sink', 60, 31, 0, 110, 62, 90), P('wash', 'washer', 170, 30, 0, 60, 60, 85), P('shelf', 'shelf', 16, 120, 270, 60, 30, 90)]
};
export const crooked = {
  v: 2, id: 's3', name: 'Attic', type: 'living', poly: [[0, 60], [90, 0], [330, 0], [410, 120], [360, 330], [140, 370], [0, 250]], h: 240, floor: 'herring', style: 'clay', fixed: [],
  openings: [{ id: 'o1', kind: 'window', wall: 1, at: 50, w: 130, h: 120, sill: 90 }, { id: 'o2', kind: 'window', wall: 3, at: 60, w: 90, h: 120, sill: 90 }, { id: 'o3', kind: 'door', wall: 5, at: 50, w: 80, h: 200, sill: 0, hinge: 'b', swing: 'in' }],
  items: [P('sofa', 'sofa', 60, 160, 270, 180, 90, 80), P('coffee', 'coffee', 165, 160, 90, 90, 50, 38), P('tv', 'tv', 330, 225, 103, 120, 40, 48), P('plant', 'plant', 300, 50, 0, 50, 50, 150), P('rug', 'round', 200, 290, 0, 80, 80, 74, { seats: 2 })]
};
/* nine metres by six, a corner missing, 30 pieces */
const many = [P('sofa', 'corner', 150, 90, 0, 280, 170, 83), P('coffee', 'coffee', 165, 225, 0, 110, 55, 40), P('tv', 'tv', 160, 330, 180, 180, 40, 48), P('rug', 'rug', 165, 210, 0, 260, 180, 1), P('arm', 'armchair', 330, 225, 90, 85, 85, 85), P('lamp', 'lamp', 325, 40, 0, 38, 38, 155), P('plant', 'plant', 30, 300, 0, 50, 50, 150), P('book', 'bookcase', 440, 17, 0, 160, 32, 210), P('table', 'dining', 660, 200, 0, 180, 90, 75, { seats: 6 }), P('side', 'sideboard', 660, 24, 0, 180, 45, 78), P('mirror', 'mirror', 815, 25, 0, 60, 30, 170), P('desk', 'desk', 845, 160, 90, 140, 80, 74), P('shelf', 'shelf', 880, 300, 90, 80, 40, 90), P('plant2', 'plant', 870, 370, 0, 45, 45, 120), P('fridge', 'fridge', 865, 565, 90, 60, 66, 185), P('c1', 'counter', 865, 475, 90, 120, 62, 90), P('hob', 'hob', 800, 565, 180, 60, 62, 90), P('sink', 'sink', 710, 565, 180, 120, 62, 90), P('c2', 'counter', 590, 565, 180, 120, 62, 90), P('wash', 'washer', 500, 565, 180, 60, 60, 85), P('island', 'island', 680, 430, 0, 160, 80, 90), P('ch1', 'chair', 640, 365, 180, 42, 42, 88), P('ch2', 'chair', 720, 365, 180, 42, 42, 88), P('pouf', 'pouf', 255, 270, 0, 48, 48, 42), P('bench', 'bench', 470, 300, 90, 130, 38, 45), P('console', 'console', 500, 200, 90, 110, 32, 80), P('night', 'night', 25, 210, 270, 40, 40, 52), P('piano', 'piano', 400, 330, 180, 150, 60, 115), P('rug2', 'rug', 660, 200, 0, 260, 180, 1), P('lamp2', 'lamp', 560, 40, 0, 38, 38, 160)];
export const large = {
  v: 2, id: 's4', name: 'Large', type: 'living', poly: [[0, 0], [900, 0], [900, 600], [460, 600], [460, 380], [0, 380]], h: 280, floor: 'walnut', style: 'forest', fixed: [],
  openings: [{ id: 'o1', kind: 'balcony', wall: 5, at: 120, w: 180, h: 220, sill: 0 }, { id: 'o2', kind: 'window', wall: 1, at: 180, w: 160, h: 130, sill: 95 }, { id: 'o3', kind: 'window', wall: 0, at: 560, w: 140, h: 110, sill: 110 }, { id: 'o4', kind: 'door', wall: 3, at: 60, w: 90, h: 208, sill: 0, hinge: 'a', swing: 'in' }], items: many
};

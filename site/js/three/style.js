/* Colours for every slot. room.style is a name from this list or an object with any of the same fields; room.floor a name from FLOORS.
   On top of that a person may paint: room.look.w (all walls), room.look.ws (single walls), room.look.c (ceiling), item.c (one piece). */
import { S } from './mesh.js';
export const STYLES = {
  warm: { wall: '#EFE6D8', accent: '#D9C3A3', fabric: '#C9BBA3', fabric2: '#B5673F', cushA: '#D79B2E', cushB: '#5F7F78', wood: '#BE8E5B', wood2: '#7E5230', curtain: '#F6F0E4', rug: '#E7DCC8', pot: '#B8683C', door: '#EDE8DC', rugP: 0 },
  shutter: { wall: '#E8EDE4', accent: '#4D8F86', fabric: '#D8D2C2', fabric2: '#C65F38', cushA: '#D79B2E', cushB: '#2C6E68', wood: '#B8834F', wood2: '#7E5230', curtain: '#F0EDE2', rug: '#E9E2D2', pot: '#C2623B', door: '#E3EAE3', rugP: 1 },
  pome: { wall: '#F3E6DE', accent: '#9C3A44', fabric: '#8C2F3C', fabric2: '#D9B08A', cushA: '#E7C6B4', cushB: '#C8622F', wood: '#8F5B38', wood2: '#5B3622', curtain: '#F2E2D8', rug: '#EAD6C6', pot: '#6E2430', door: '#EFE2DA', rugP: 0 },
  olive: { wall: '#F0EEDC', accent: '#7D8A4C', fabric: '#7F8A54', fabric2: '#D9C49A', cushA: '#E2A33A', cushB: '#EFE7CF', wood: '#C19458', wood2: '#8C6234', curtain: '#F3EFDF', rug: '#E8DFC4', pot: '#B8683C', door: '#EAE9D6', rugP: 0 },
  lavender: { wall: '#EDEAF3', accent: '#8C80C0', fabric: '#6F66A3', fabric2: '#E3B04B', cushA: '#F0D9A8', cushB: '#B7AEDC', wood: '#C79C6C', wood2: '#8D6542', curtain: '#F1EEF7', rug: '#E2DCEF', pot: '#5A4F93', door: '#EAE7F1', rugP: 2 },
  night: { wall: '#5E7C8C', accent: '#2E4B5E', fabric: '#B86F3A', fabric2: '#D8CFBE', cushA: '#E3B45C', cushB: '#1F3646', wood: '#8A5A36', wood2: '#54341F', curtain: '#C9D3D4', rug: '#C8BBA4', pot: '#D9C9A8', door: '#6B8796', rugP: 1 },
  chalk: { wall: '#F5F4F1', accent: '#CFCBC2', fabric: '#E6E2D9', fabric2: '#2D2D2C', cushA: '#B9B4A8', cushB: '#3B3B39', wood: '#D3B48A', wood2: '#2A2723', curtain: '#F7F6F2', rug: '#DEDAD0', pot: '#2B2B2A', door: '#F1F0EC', rugP: 1 },
  sage: { wall: '#EEF0E6', accent: '#A9B697', fabric: '#EDE5D4', fabric2: '#8A9A78', cushA: '#C8784B', cushB: '#5E6E50', wood: '#D2AB78', wood2: '#9C744A', curtain: '#F5F2E8', rug: '#E5DECB', pot: '#C27A52', door: '#EFF0E8', rugP: 0 },
  clay: { wall: '#F1E4D6', accent: '#C08262', fabric: '#E9DCC8', fabric2: '#A9583A', cushA: '#8E4A33', cushB: '#D9A679', wood: '#A8713F', wood2: '#6A4226', curtain: '#F7EDE0', rug: '#DEC9AE', pot: '#9A4F33', door: '#F0E6D9', rugP: 1 },
  sea: { wall: '#F0F4F2', accent: '#6FA3A6', fabric: '#F0EBDF', fabric2: '#3F7480', cushA: '#E9B45A', cushB: '#7FB2B4', wood: '#D8B88C', wood2: '#A88356', curtain: '#F6F8F5', rug: '#DCE4DF', pot: '#4C8790', door: '#F2F5F3', rugP: 2 },
  denim: { wall: '#ECEEEF', accent: '#6E8BA3', fabric: '#4E6780', fabric2: '#C98F52', cushA: '#E6D3B4', cushB: '#B4553A', wood: '#B98A5B', wood2: '#6F4C30', curtain: '#F2F2EF', rug: '#D8D6CE', pot: '#38506A', door: '#EEEFEF', rugP: 0 },
  forest: { wall: '#E9E6D9', accent: '#3F5644', fabric: '#B98A5A', fabric2: '#4B614D', cushA: '#E0C48E', cushB: '#2F4335', wood: '#A67646', wood2: '#5E3D25', curtain: '#EFE9D9', rug: '#D9CDB2', pot: '#C9A35C', door: '#E9E6D9', rugP: 1 }
};
/* what goes together: walls and pieces with a floor */
export const SETS = [['warm', 'oak'], ['sage', 'birch'], ['shutter', 'tile'], ['clay', 'cotto'], ['olive', 'herring'], ['sea', 'birch'], ['denim', 'oak'], ['forest', 'herring'], ['lavender', 'birch'], ['pome', 'walnut'], ['night', 'walnut'], ['chalk', 'marble']];
/* name: [colour, pattern 0 planks, 1 herringbone, 2 tiles, 3 marble, 4 terrazzo, 5 carpet or plain] */
export const FLOORS = { oak: ['#C0935F', 0], birch: ['#DDC59E', 0], walnut: ['#7C5236', 0], herring: ['#B98B58', 1], tile: ['#CFCBC0', 2], cotto: ['#B9714C', 2], slate: ['#6A6D6E', 2], marble: ['#E6E3DC', 3], mosaic: ['#CFC6B4', 4], carpet: ['#B9AD9B', 5] };
/* wall paint with plain names: words cw_… */
export const PAINTS = { white: '#F5F3EE', milk: '#F0E9DB', linen: '#E5DBC8', sand: '#DBC7A5', clay: '#C9A78B', terra: '#BE7354', brick: '#96503D', peach: '#EDC9AF', rose: '#DBB3AA', wine: '#6F2F39', straw: '#E8D292', mustard: '#C79A35', olive: '#8D8F5D', sage: '#B5C0A6', forest: '#4C5E47', mint: '#CFE1D3', sea: '#8EB5B0', petrol: '#2F5C63', sky: '#C5D9E3', jeans: '#7893AA', night: '#2D3F51', lavender: '#CCC4DB', fog: '#D3D5D1', stone: '#A8A59C', coal: '#47484C' };
/* cloth and wood for the pieces: words cf_…, cv_… */
export const CLOTHS = { cream: '#ECE4D4', oat: '#C9BBA3', fog: '#A3A39E', coal: '#494C50', rose: '#D3ABA0', rust: '#B5633D', wine: '#7E2C39', mustard: '#D09A34', olive: '#7E8955', sea: '#5E847F', petrol: '#2E5A62', navy: '#2F4259' };
export const WOODS = { white: '#EFEDE6', birch: '#DDC096', oak: '#BE8E5B', honey: '#A9713D', walnut: '#744A2E', black: '#2F2B28', sage: '#A7B297', petrol: '#3B626A', rose: '#D3ABA0', wine: '#6F2F39', straw: '#E1C67F', fog: '#B9BAB5' };
/* what the shader does with a slot */
export const MAT = { paint: 0, cloth: 1, wood: 2, woodUp: 3, floor: 4, metal: 5, satin: 6, screen: 7, leaf: 8, shade: 9, rug: 10, art: 11, glass: 12, cut: 13, veil: 14, mirror: 15 };
const HEX = /^#[0-9a-f]{6}$/i;
export const styleOf = room => { const s = room && room.style, l = room && room.look, w = l && HEX.test(l.w) ? l.w : room && HEX.test(room.wall) ? room.wall : ''; return { ...STYLES.warm, ...(typeof s === 'string' ? STYLES[s] || (HEX.test(s) ? { wall: s } : {}) : s || {}), ...(w ? { wall: w } : {}) }; };
export const floorOf = room => { const f = room && room.floor; return FLOORS[f] || (HEX.test(f) ? [f, 5] : FLOORS.oak); };
/* the colour of wall i. accent = the wall that a set paints in its second colour; a person's own paint for all walls covers that one too */
export const wallColour = (room, i, accent, s = styleOf(room)) => { const l = room.look || {}; return l.ws && HEX.test(l.ws[i]) ? l.ws[i] : HEX.test(l.w) ? l.w : i === accent ? s.accent : s.wall; };
export function table(room) { // slot name → [hex, material]
  const s = styleOf(room), f = floorOf(room), M = MAT, c = room && room.look && HEX.test(room.look.c) ? room.look.c : '#F6F5F1';
  return { wall: [s.wall, M.paint], accent: [s.accent, M.paint], floor: [f[0], M.floor], trim: ['#F4F2EC', M.paint], fabric: [s.fabric, M.cloth], fabric2: [s.fabric2, M.cloth], cushA: [s.cushA, M.cloth], cushB: [s.cushB, M.cloth], wood: [s.wood, M.wood], woodV: [s.wood, M.woodUp], wood2: [s.wood2, M.woodUp], metal: ['#B79A63', M.metal], white: ['#F3F2ED', M.satin], screen: ['#0C0F13', M.screen], glass: ['#D5E6EE', M.glass], leaf: ['#4F7D45', M.leaf], pot: [s.pot, M.paint], curtain: [s.curtain, M.veil], rug: [s.rug, M.rug], book1: [s.accent, M.paint], book2: [s.cushA, M.paint], book3: [s.fabric2, M.paint], shade: ['#F6EBD2', M.shade], art: ['#FFFFFF', M.art], door: [s.door, M.satin], cut: ['#3B352D', M.cut], dark: ['#1D1E20', M.satin], ceramic: ['#F2F0EA', M.satin], steel: ['#C6CACC', M.metal], linen: ['#EFE9DC', M.cloth], stone: ['#E9E6DE', M.satin], ceil: [c, M.paint] };
}
export const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
export function slots(room) { const o = new Float32Array(128), t = table(room); for (const k in t) o.set([...lin(t[k][0]), t[k][1]], S[k] * 4); return o; }
/* which slot carries a piece: the one with the most surface. Works for every shape, also for new ones. m = the bare mesh */
const NOT = new Set(['metal', 'steel', 'screen', 'glass', 'leaf', 'dark', 'shade', 'linen', 'wood2'].map(k => S[k]));
export function mainSlot(m) {
  const A = new Float32Array(32), p = m.p; for (let i = 0; i < m.i.length; i += 3) { const [a, b, c] = [m.i[i] * 3, m.i[i + 1] * 3, m.i[i + 2] * 3], u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]; A[m.s[m.i[i]]] += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }
  A[S.wood] += A[S.woodV]; A[S.woodV] = 0; let b = S.wood, q = 0; A.forEach((v, i) => { if (!NOT.has(i) && v > q) { q = v; b = i; } }); return b;
}

/* Colours for every slot. room.style is a name from this list or an object with any of the same fields; room.floor a name from FLOORS. */
import { S } from './mesh.js';
export const STYLES = {
  warm: { wall: '#EFE6D8', accent: '#D9C3A3', fabric: '#C9BBA3', fabric2: '#B5673F', cushA: '#D79B2E', cushB: '#5F7F78', wood: '#BE8E5B', wood2: '#7E5230', curtain: '#F6F0E4', rug: '#E7DCC8', pot: '#B8683C', door: '#EDE8DC', rugP: 0 },
  shutter: { wall: '#E8EDE4', accent: '#4D8F86', fabric: '#D8D2C2', fabric2: '#C65F38', cushA: '#D79B2E', cushB: '#2C6E68', wood: '#B8834F', wood2: '#7E5230', curtain: '#F0EDE2', rug: '#E9E2D2', pot: '#C2623B', door: '#E3EAE3', rugP: 1 },
  pome: { wall: '#F3E6DE', accent: '#9C3A44', fabric: '#8C2F3C', fabric2: '#D9B08A', cushA: '#E7C6B4', cushB: '#C8622F', wood: '#8F5B38', wood2: '#5B3622', curtain: '#F2E2D8', rug: '#EAD6C6', pot: '#6E2430', door: '#EFE2DA', rugP: 0 },
  olive: { wall: '#F0EEDC', accent: '#7D8A4C', fabric: '#7F8A54', fabric2: '#D9C49A', cushA: '#E2A33A', cushB: '#EFE7CF', wood: '#C19458', wood2: '#8C6234', curtain: '#F3EFDF', rug: '#E8DFC4', pot: '#B8683C', door: '#EAE9D6', rugP: 0 },
  lavender: { wall: '#EDEAF3', accent: '#8C80C0', fabric: '#6F66A3', fabric2: '#E3B04B', cushA: '#F0D9A8', cushB: '#B7AEDC', wood: '#C79C6C', wood2: '#8D6542', curtain: '#F1EEF7', rug: '#E2DCEF', pot: '#5A4F93', door: '#EAE7F1', rugP: 2 },
  night: { wall: '#5E7C8C', accent: '#2E4B5E', fabric: '#B86F3A', fabric2: '#D8CFBE', cushA: '#E3B45C', cushB: '#1F3646', wood: '#8A5A36', wood2: '#54341F', curtain: '#C9D3D4', rug: '#C8BBA4', pot: '#D9C9A8', door: '#6B8796', rugP: 1 },
  chalk: { wall: '#F5F4F1', accent: '#CFCBC2', fabric: '#E6E2D9', fabric2: '#2D2D2C', cushA: '#B9B4A8', cushB: '#3B3B39', wood: '#D3B48A', wood2: '#2A2723', curtain: '#F7F6F2', rug: '#DEDAD0', pot: '#2B2B2A', door: '#F1F0EC', rugP: 1 }
};
/* name: [colour, pattern 0 planks, 1 herringbone, 2 tiles, 3 marble, 4 terrazzo, 5 carpet or plain] */
export const FLOORS = { oak: ['#C0935F', 0], walnut: ['#7C5236', 0], herring: ['#B98B58', 1], tile: ['#CFCBC0', 2], marble: ['#E6E3DC', 3], mosaic: ['#CFC6B4', 4], carpet: ['#B9AD9B', 5] };
/* what the shader does with a slot */
export const MAT = { paint: 0, cloth: 1, wood: 2, woodUp: 3, floor: 4, metal: 5, satin: 6, screen: 7, leaf: 8, shade: 9, rug: 10, art: 11, glass: 12, cut: 13 };
const HEX = /^#[0-9a-f]{6}$/i;
export const styleOf = room => { const s = room && room.style; return { ...STYLES.warm, ...(typeof s === 'string' ? STYLES[s] || (HEX.test(s) ? { wall: s } : {}) : s || {}), ...(room && HEX.test(room.wall) ? { wall: room.wall } : {}) }; };
export const floorOf = room => { const f = room && room.floor; return FLOORS[f] || (HEX.test(f) ? [f, 5] : FLOORS.oak); };
export function table(room) { // slot name → [hex, material]
  const s = styleOf(room), f = floorOf(room), M = MAT;
  return { wall: [s.wall, M.paint], accent: [s.accent, M.paint], floor: [f[0], M.floor], trim: ['#F4F2EC', M.paint], fabric: [s.fabric, M.cloth], fabric2: [s.fabric2, M.cloth], cushA: [s.cushA, M.cloth], cushB: [s.cushB, M.cloth], wood: [s.wood, M.wood], woodV: [s.wood, M.woodUp], wood2: [s.wood2, M.woodUp], metal: ['#B79A63', M.metal], white: ['#F3F2ED', M.satin], screen: ['#0C0F13', M.screen], glass: ['#D5E6EE', M.glass], leaf: ['#4F7D45', M.leaf], pot: [s.pot, M.paint], curtain: [s.curtain, M.cloth], rug: [s.rug, M.rug], book1: [s.accent, M.paint], book2: [s.cushA, M.paint], book3: [s.fabric2, M.paint], shade: ['#F6EBD2', M.shade], art: ['#FFFFFF', M.art], door: [s.door, M.satin], cut: ['#2B2620', M.cut], dark: ['#1D1E20', M.satin], ceramic: ['#F2F0EA', M.satin], steel: ['#C6CACC', M.metal], linen: ['#EFE9DC', M.cloth], stone: ['#E9E6DE', M.satin], ceil: ['#F6F5F1', M.paint] };
}
export const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
export function slots(room) { const o = new Float32Array(128), t = table(room); for (const k in t) o.set([...lin(t[k][0]), t[k][1]], S[k] * 4); return o; }

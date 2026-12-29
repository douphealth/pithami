/* Real products for the comparison. Every number was read on the maker's own page on the day that stands beside it; no prices, no stock, no pictures of the maker, no paid links.
   dims: width, depth, height as it stands. cartons: every box, width, height, length as the maker lists them. A product that a person adds has the same shape and by: 'mine'. */
import { KINDS } from './catalog.js';

const D = '2026-12-29', I = 'https://www.ikea.com/gb/en/p/';
export const READY = [
  { id: 'ektorp', kind: 'sofa', name: 'EKTORP 3-seat sofa', maker: 'IKEA', no: '295.090.12', url: I + 'ektorp-3-seat-sofa-kilanda-light-beige-s29509012/', checked: D, dims: [218, 88, 88], cartons: [[86, 42, 202], [38, 14, 57]] },
  { id: 'kivik', kind: 'sofa', name: 'KIVIK 3-seat sofa', maker: 'IKEA', no: '694.405.96', url: I + 'kivik-3-seat-sofa-tibbleby-beige-grey-s69440596/', checked: D, dims: [228, 95, 83], cartons: [[90, 50, 184], [90, 28, 96], [37, 11, 57]] },
  { id: 'brimnes', kind: 'wardrobe', name: 'BRIMNES wardrobe, 3 doors', maker: 'IKEA', no: '404.079.22', url: I + 'brimnes-wardrobe-with-3-doors-white-40407922/', checked: D, dims: [117, 50, 190], cartons: [[52, 6, 195], [52, 6, 189], [52, 6, 161]] },
  { id: 'kleppstad', kind: 'wardrobe', name: 'KLEPPSTAD wardrobe, 3 doors', maker: 'IKEA', no: '004.417.58', url: I + 'kleppstad-wardrobe-with-3-doors-white-00441758/', checked: D, dims: [117, 55, 176], cartons: [[56, 7, 173], [47, 5, 174], [56, 5, 181]] },
  { id: 'billy', kind: 'bookcase', name: 'BILLY bookcase', maker: 'IKEA', no: '002.638.50', url: I + 'billy-bookcase-white-00263850/', checked: D, dims: [80, 28, 202], cartons: [[30, 13, 206]] },
  { id: 'kallax', kind: 'bookcase', name: 'KALLAX shelving unit', maker: 'IKEA', no: '802.758.87', url: I + 'kallax-shelving-unit-white-80275887/', checked: D, dims: [76.5, 39, 146.5], cartons: [[41, 16, 150]] },
  { id: 'micke', kind: 'desk', name: 'MICKE desk', maker: 'IKEA', no: '802.130.74', url: I + 'micke-desk-white-80213074/', checked: D, dims: [105, 50, 75], cartons: [[74, 11, 112]] }
];
const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n) : '', size = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
/* only a plain web address of a shop: https, no name and password in it */
export function link(v) { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') ? u.href.slice(0, 400) : ''; } catch { return ''; } }
export function product(q) {
  if (!q || typeof q !== 'object' || !Object.hasOwn(KINDS, q.kind) || !Array.isArray(q.dims) || q.dims.length !== 3 || !q.dims.every(v => size(v, 2, 900)) || !text(q.name, 60)) return null;
  const boxes = (Array.isArray(q.cartons) ? q.cartons : []).filter(b => Array.isArray(b) && b.length === 3 && b.every(v => size(v, 1, 900))).slice(0, 12); return { id: /^[a-z0-9]{2,20}$/.test(q.id) ? q.id : 'p' + Math.random().toString(36).slice(2, 9), kind: q.kind, name: text(q.name, 60), maker: text(q.maker, 40), url: link(q.url), checked: /^\d{4}-\d\d-\d\d$/.test(q.checked) ? q.checked : '', dims: q.dims.slice(), cartons: boxes, by: 'mine' };
}

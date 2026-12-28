/* The test for the graphics chip: a drawn room, and what the three nets say about it on the processor. Written by test/brain-known.mjs. */
/** a room in one-point perspective with a door, a window, a bed and a cupboard */
export function scene(w, h) {
  const b = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w, v = (y + 0.5) / h, a = (u - 0.52) / 0.24, c = (v - 0.45) / 0.17, m = Math.max(1, Math.abs(a), Math.abs(c)), far = 1 / m; let r = 214, g = 206, l = 192, k = 0.72 + 0.2 * m / 3;
    if (m > 1) { if (Math.abs(c) >= Math.abs(a)) { if (c < 0) { r = 240; g = 240; l = 236; } else { r = 158; g = 112; l = 70; k = 0.75 + 0.1 * Math.sin(a * far * 40) * far; } } else if (a < 0 && a > -2 && Math.abs(c * far + 0.2) < 0.45) { r = 226; g = 240; l = 255; k = 1; } else k *= a < 0 ? 0.8 : 0.94; }
    else if (a > 0.3 && a < 0.8 && c > -0.55) { r = 122; g = 82; l = 52; k = 0.9; if (Math.abs(a - 0.37) < 0.025 && Math.abs(c - 0.25) < 0.05) { r = g = l = 210; } }
    if (u > 0.72 && u < 0.95 && v > 0.3 && v < 0.82) { r = 150; g = 104; l = 66; k = u > 0.835 && u < 0.84 ? 0.4 : 0.85; }
    if (u > 0.08 && u < 0.56 && v > 0.62 && v < 0.93) { r = 236; g = 236; l = 240; k = v > 0.8 ? 0.72 : 0.96; if (v < 0.7 && (u < 0.29 && u > 0.12 || u > 0.34 && u < 0.52)) { r = 250; g = 250; l = 250; k = 1; } if (v > 0.72 && v < 0.8) { r = 70; g = 96; l = 150; } }
    const i = (y * w + x) * 4; b[i] = r * k; b[i + 1] = g * k; b[i + 2] = l * k; b[i + 3] = 255; } return b;
}
export const KNOWN = {
  names: {size: [512,512],says: [5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,0,5,5,5,5,5,5,5,5,5,5,5,5,5,0,5,5,5,5,5,5,5,5,5,5,5,5,5,5,0,0,5,5,5,5,5,5,5,5,5,5,5,5,0,0,0,0,5,5,5,5,5,5,5,5,5,5,5,0,0,0,0,0,5,5,5,5,5,5,5,5,5,0,0,0,0,0,0,0,5,5,5,5,5,5,5,5,0,0,0,0,0,0,0,0,5,5,5,5,5,5,5,5,0,0,0,0,0,0,0,0,5,5,5,5,5,5,5,5,5,5,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,5,5,0,0,0,0,0,0,0,0,0,0,0,0,3,3,3,3,3,0,0,0,0,0,0,0,0,0,0,0,3,3,3,3,0,0,0,0,0,0,0,0,0,0,0,0,3,3,3,3,0,0,0,0,0,0,0,0,0,0,0,0]},
  deep: {size: [210,280],says: [4.94,4.944,4.897,4.864,4.833,4.789,4.736,4.603,6.224,7.481,7.77,7.657,7.602,7.493,5.744,4.838,6.259,7.639,9.182,9.261,9.301,9.244,4.925,4.655,6.19,7.659,9.212,9.173,9.047,9.014,4.853,4.608,5.653,8.89,9.432,9.428,6.919,7.209,4.925,4.731,4.601,5.834,6.006,5.931,4.385,4.405,4.32,4.262]},
  boxes: {size: [640,640],says: [[0.7187,0.2985,0.9504,0.8247,13,0.504,42,0.092,7,0.086],[-0.0005,0.6176,1.0005,0.9998,76,0.45,51,0.281,192,0.174],[0.7183,0.2987,0.8387,0.8221,13,0.402,80,0.112,42,0.087],[0.5914,0.3553,0.7145,0.6235,13,0.373,80,0.193,17,0.158]]}
};
const grid = (n, m, w, h, f) => { const L = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) L.push(f(((j + 0.5) / m * h | 0) * w + ((i + 0.5) / n * w | 0))); return L; };
export const brief = (k, r, w, h) => k === 'names' ? grid(16, 16, w, h, i => r.lab[i]) : k === 'deep' ? grid(8, 6, w, h, i => Math.round(r.dep[i] * 1000) / 1000) : r.box.slice(0, 4);
/** the same answer, but for what rounding does? */
export function same(k, r, w, h) {
  const A = KNOWN[k].says, B = brief(k, r, w, h); if (k === 'names') return A.filter((v, i) => v === B[i]).length > 0.94 * A.length; if (k === 'deep') return A.reduce((s, v, i) => s + Math.abs(B[i] / v - 1), 0) / A.length < 0.03; // NaN: false
  return A.every(a => r.box.some(b => b[4] === a[4] && Math.abs(b[5] - a[5]) < 0.12 && [0, 1, 2, 3].every(i => Math.abs(a[i] - b[i]) < 0.03)));
}

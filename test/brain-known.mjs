/* node brain-known.mjs : writes js/brain-check.js, the drawn room and what the nets say about it on the processor */
import { lab } from './brain-lab.mjs'; import fs from 'node:fs'; const A = new URL('../site/js/brain-check.js', import.meta.url);
const code = known => `/* The test for the graphics chip: a drawn room, and what the three nets say about it on the processor. Written by test/brain-known.mjs. */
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
export const KNOWN = ${known};
const grid = (n, m, w, h, f) => { const L = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) L.push(f(((j + 0.5) / m * h | 0) * w + ((i + 0.5) / n * w | 0))); return L; };
export const brief = (k, r, w, h) => k === 'names' ? grid(16, 16, w, h, i => r.lab[i]) : k === 'deep' ? grid(8, 6, w, h, i => Math.round(r.dep[i] * 1000) / 1000) : r.box.slice(0, 4);
/** the same answer, but for what rounding does? */
export function same(k, r, w, h) {
  const A = KNOWN[k].says, B = brief(k, r, w, h); if (k === 'names') return A.filter((v, i) => v === B[i]).length > 0.94 * A.length; if (k === 'deep') return A.reduce((s, v, i) => s + Math.abs(B[i] / v - 1), 0) / A.length < 0.03; // NaN: false
  return A.every(a => r.box.some(b => b[4] === a[4] && Math.abs(b[5] - a[5]) < 0.12 && [0, 1, 2, 3].every(i => Math.abs(a[i] - b[i]) < 0.03)));
}
`;
const SZ = { names: [512, 512], deep: [210, 280], boxes: [640, 640] }, none = JSON.stringify(Object.fromEntries(Object.entries(SZ).map(([k, size]) => [k, { size, says: [] }]))); fs.writeFileSync(A, code(none)); const L = await lab();
try {
  const K = await L.p.evaluate(async none => { const { scene, brief } = await import('/js/brain-check.js'), { USE } = await import('/js/brain.js'), w = new Worker('/js/brain-worker.js', { type: 'module' }), ask = (op, args) => new Promise((y, n) => { const id = Math.random(), f = e => { if (e.data.id !== id) return; w.removeEventListener('message', f); e.data.error ? n(new Error(e.data.error)) : y(e.data.out); }; w.addEventListener('message', f); w.postMessage({ id, op, args }); }); await new Promise(r => { w.onmessage = () => r(); }); w.onmessage = null; await ask('start', { gpu: false }); const K = JSON.parse(none); for (const k in K) { const [W, H] = K[k].size, r = await ask(k, { rgba: scene(W, H), w: W, h: H, use: USE }); K[k].says = brief(k, r, W, H); } w.terminate(); return K; }, none);
  fs.writeFileSync(A, code('{\n  ' + Object.entries(K).map(([k, v]) => k + ': ' + JSON.stringify(v).replace(/"(\w+)":/g, '$1: ')).join(',\n  ') + '\n}')); console.log(JSON.stringify(K.boxes), JSON.stringify(K.deep), [...new Set(K.names.says)].join());
} catch (e) { console.log('ERR', e.message); } await L.end(); process.exit();

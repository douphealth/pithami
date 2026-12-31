/* What has to be done with the dots of a photo: read its turn and lens, shrink it, find the wall, paint it. Nothing leaves the phone. */
import { clamp, inside, el } from './base.js';

/* → { turn 1…8, f35 (mm, 0 = unknown), w, h as stored } from the first bytes of a JPEG */
export function exif(buf) {
  const v = new DataView(buf), o = { turn: 1, f35: 0, w: 0, h: 0 }; if (v.byteLength < 12 || v.getUint16(0) !== 0xFFD8) return o; let p = 2, fl = 0, fpx = 0, fpy = 0, fpu = 2, px = 0, py = 0;
  try {
    while (p + 9 < v.byteLength) {
      if (v.getUint8(p) !== 0xFF) break; const m = v.getUint8(p + 1), n = v.getUint16(p + 2); if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { o.h = v.getUint16(p + 5); o.w = v.getUint16(p + 7); break; }
      if (m === 0xE1 && v.getUint32(p + 4) === 0x45786966) { const t = p + 10, le = v.getUint16(t) === 0x4949, u2 = q => v.getUint16(t + q, le), u4 = q => v.getUint32(t + q, le), rat = q => { const at = u4(q), d = u4(at + 4); return d ? u4(at) / d : 0; }, dir = (at, f) => { const c = u2(at); for (let i = 0; i < c; i++) { const e = at + 2 + i * 12; f(u2(e), u2(e + 2), e + 8); } }; let sub = 0; try { dir(u4(4), (tag, ty, e) => { if (tag === 0x112) o.turn = clamp(u2(e), 1, 8); if (tag === 0x8769) sub = u4(e); }); if (sub) dir(sub, (tag, ty, e) => { if (tag === 0xA405) o.f35 = ty === 4 ? u4(e) : u2(e); else if (tag === 0x920A && ty === 5) fl = rat(e); else if (tag === 0xA20E && ty === 5) fpx = rat(e); else if (tag === 0xA20F && ty === 5) fpy = rat(e); else if (tag === 0xA210) fpu = u2(e); else if (tag === 0xA002) px = ty === 4 ? u4(e) : u2(e); else if (tag === 0xA003) py = ty === 4 ? u4(e) : u2(e); }); } catch (x) { /* damaged note: go without */ } }
      if (m === 0xDA) break; p += 2 + n;
    }
  } catch (x) { /* short file */ }
  if (!(o.f35 > 8 && o.f35 < 400) && fl > 0.5 && fl < 200 && (fpx > 0 || fpy > 0)) {
    const mm = { 2: 25.4, 3: 10, 4: 1, 5: 0.001 }[fpu] || 25.4, pw = px || o.w, ph = py || o.h;
    const sw = fpx > 0 && pw > 0 ? pw / fpx * mm : 0, sh = fpy > 0 && ph > 0 ? ph / fpy * mm : 0;
    const sensor = sw > 0 && sh > 0 ? Math.hypot(sw, sh) : 0;
    if (sensor > 1.5 && sensor < 100) o.f35 = fl * 43.27 / sensor;
    else if (Math.max(sw, sh) > 1.5 && Math.max(sw, sh) < 100) o.f35 = fl * 36 / Math.max(sw, sh);
  }
  if (!(o.f35 > 8 && o.f35 < 400)) o.f35 = 0; return o;
}

/* a photo of many dots is made small beside the page: 50 million dots in one go hold everything up for two seconds. null: the browser cannot, or turns it another way than the picture itself → the plain way */
async function ahead(file, img, max, x) {
  if (typeof createImageBitmap !== 'function') return null; const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (x.turn > 1 && !CSS.supports('image-orientation', 'from-image')) return null; let b = null;
  try { b = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: W, resizeHeight: H, resizeQuality: 'high' }); if (b.width !== W || b.height !== H || x.turn >= 5 && x.w && x.w !== x.h && !(w === x.h && h === x.w)) return null; const c = el('canvas', '', { width: W, height: H }); c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0); return { canvas: c, f35: x.f35, full: [w, h] }; } catch { return null; } finally { if (b) b.close(); }
}

/* a file → { canvas (at most max dots long, upright), f35 } */
export async function load(file, max = 2000) {
  const x = exif(await file.slice(0, 262144).arrayBuffer()), url = URL.createObjectURL(file), img = new Image(); try {
    img.src = url; await img.decode(); const big = img.naturalWidth * img.naturalHeight > 5e6 && await ahead(file, img, max, x); if (big) return big; let w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) throw new Error('empty'); const swap = x.turn >= 5, self = CSS.supports('image-orientation', 'from-image'), done = swap && x.w && x.w !== x.h ? w === x.h && h === x.w : self, turn = done ? 1 : x.turn; if (turn >= 5) [w, h] = [h, w];
    const k = Math.min(1, max / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), c = el('canvas', '', { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; const T = { 2: [-1, 0, 0, 1, W, 0], 3: [-1, 0, 0, -1, W, H], 4: [1, 0, 0, -1, 0, H], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, W, 0], 7: [0, -1, -1, 0, W, H], 8: [0, -1, 1, 0, 0, H] }[turn]; if (T) g.setTransform(...T); g.drawImage(img, 0, 0, turn >= 5 ? H : W, turn >= 5 ? W : H); g.setTransform(1, 0, 0, 1, 0, 0); return { canvas: c, f35: x.f35, full: [w, h] };
  } finally { URL.revokeObjectURL(url); }
}

const LIN = new Float32Array(256).map((v, i) => Math.pow(i / 255, 2.2)), ENC = new Uint8ClampedArray(4096).map((v, i) => Math.round(255 * Math.pow(i / 4095, 1 / 2.2))), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* colour without brightness */
const tone = (r, g, b) => { const s = r + g + b + 0.02; return [r / s, g / s]; };

/* finds the free wall inside the four dots. holes: [opening, opening with its frame] as polygons; in between only what surely is wall. → { x, y, w, h, a (0…255 per dot), ref [r, g, b] } or null */
export function wallOf(canvas, quad, holes) {
  const W = canvas.width, H = canvas.height, k = Math.min(1, 480 / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)), s = el('canvas', '', { width: w, height: h }), g = s.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, n = w * h, area = new Uint8Array(n), sc = p => p.map(q => [q[0] * w / W, q[1] * h / H]), Q = sc(quad), hs = holes.map(p => p.map(sc)), L = new Float32Array(n), C = new Float32Array(2 * n);
  let count = 0, top = h, bot = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, r = LIN[d[4 * i]], gr = LIN[d[4 * i + 1]], b = LIN[d[4 * i + 2]], t = tone(r, gr, b); L[i] = 0.2126 * r + 0.7152 * gr + 0.0722 * b; C[2 * i] = t[0]; C[2 * i + 1] = t[1]; if (inside(Q, x + 0.5, y + 0.5) ) { if (hs.some(p => inside(p[0], x + 0.5, y + 0.5))) { area[i] = 3; continue; } if (hs.some(p => inside(p[1], x + 0.5, y + 0.5))) { area[i] = 2; continue; } area[i] = 1; count++; top = Math.min(top, y); bot = Math.max(bot, y); } } if (count < 200) return null;
  /* the colour seen most, mostly in the upper part, where less stands in front */
  const B = 40, hist = new Float32Array(B * B * 6), bin = i => { const a = clamp(Math.floor(C[2 * i] * B * 1.6 - B * 0.03), 0, B - 1), b = clamp(Math.floor(C[2 * i + 1] * B * 1.6 - B * 0.03), 0, B - 1), l = clamp(Math.floor(Math.pow(L[i], 1 / 2.2) * 6), 0, 5); return (a * B + b) * 6 + l; }; for (let i = 0; i < n; i++) if (area[i] === 1) hist[bin(i)] += 1.6 - (Math.floor(i / w) - top) / (bot - top + 1); let best = 0; for (let i = 1; i < hist.length; i++) if (hist[i] > hist[best]) best = i; const sum = [0, 0, 0]; let m = 0; for (let i = 0; i < n; i++) if (area[i] === 1 && bin(i) === best) { for (let c = 0; c < 3; c++) sum[c] += LIN[d[4 * i + c]]; m++; } let ref = sum.map(v => v / m), rt = tone(...ref); const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; let rl = lum(ref);
  const far = i => Math.hypot(C[2 * i] - rt[0], C[2 * i + 1] - rt[1]), lg = (i, c) => Math.log((LIN[d[4 * i + c]] + 0.004) / (ref[c] + 0.004)), other = i => Math.abs(lg(i, 1) - (lg(i, 0) + lg(i, 2)) / 2) > 0.07;
  /* from there it spreads over the wall, through soft shadows, and stops at edges */
  const M = new Uint8Array(n), Z = new Int32Array(n); let a = 0, z = 0; for (let i = 0; i < n; i++) if (area[i] === 1 && far(i) < 0.016 && !other(i) && Math.abs(L[i] / rl - 1) < 0.22) { M[i] = 1; Z[z++] = i; }
  while (a < z) { const i = Z[a++], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && area[j] && area[j] < 3 && !M[j] && far(j) < (area[j] === 2 ? 0.02 : 0.045) && L[j] > rl * 0.12 && L[j] < rl * 3 && Math.abs(Math.log((L[j] + 0.01) / (L[i] + 0.01))) < (area[j] === 2 ? 0.05 : 0.13) && !other(j)) { M[j] = 1; Z[z++] = j; } }
  /* single dots out, small gaps closed */
  for (let r = 0; r < 2; r++) { const N = M.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; let q = 0; for (let e = -1; e <= 1; e++) q += N[i - w + e] + N[i + e] + N[i + w + e]; M[i] = area[i] && area[i] < 3 && q >= 5 ? 1 : 0; } } let mm = 0; const acc = [0, 0, 0]; for (let i = 0; i < n; i++) if (M[i]) { mm++; for (let c = 0; c < 3; c++) acc[c] += LIN[d[4 * i + c]]; } if (mm < 120) return null; const list = []; for (let i = 0; i < n; i++) if (M[i]) list.push(L[i]); list.sort((p, q) => p - q); const med = list[list.length >> 1], al = lum(acc); ref = acc.map(v => v / al * med); rt = tone(...ref); rl = med;
  /* the same at full size; the real edge is found again in the full picture */
  const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]), X0 = clamp(Math.floor(Math.min(...xs)), 0, W - 1), Y0 = clamp(Math.floor(Math.min(...ys)), 0, H - 1), X1 = clamp(Math.ceil(Math.max(...xs)), X0 + 1, W), Y1 = clamp(Math.ceil(Math.max(...ys)), Y0 + 1, H), bw = X1 - X0, bh = Y1 - Y0, full = canvas.getContext('2d').getImageData(X0, Y0, bw, bh).data, A = new Uint8Array(bw * bh);
  const edge = quad.map((p, i) => { const q = quad[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p, [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]]; }), sg = Math.sign((quad[1][0] - quad[0][0]) * (quad[2][1] - quad[1][1]) - (quad[1][1] - quad[0][1]) * (quad[2][0] - quad[1][0])) || 1;
  /* near an edge: the wall's colour on one side (F), the other thing's colour on the other (B); each dot of the full picture lies somewhere between the two */
  const kind = new Uint8Array(n), FB = new Float32Array(6 * n), same = (x, y, v) => { for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) if (M[b * w + a] !== v && area[b * w + a]) return false; return true; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let one = 0, not = 0; for (let b = Math.max(0, y - 2); b <= Math.min(h - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(w - 1, x + 2); a++) { const j = b * w + a; if (M[j]) one = 1; else if (area[j]) not = 1; } if (!one) continue; const i = y * w + x; if (!not) { kind[i] = 1; continue; }
    const S = [0, 0, 0, 0, 0, 0], N = [0, 0]; for (let pass = 0; pass < 2; pass++) for (let b = Math.max(0, y - 4); b <= Math.min(h - 1, y + 4); b++) for (let a = Math.max(0, x - 4); a <= Math.min(w - 1, x + 4); a++) { const j = b * w + a, v = M[j], o = v ? 0 : 1; if (!area[j] || (pass ? N[o] >= 1e-3 && !N[o + 2] : !same(a, b, v))) continue; if (pass) N[o + 2] = 1; const q = 1 / (1 + (a - x) ** 2 + (b - y) ** 2); N[o] += q; for (let c = 0; c < 3; c++) S[3 * o + c] += q * d[4 * j + c]; }
    if (!N[1]) { kind[i] = 1; continue; } if (!N[0]) continue; let df = 0; for (let c = 0; c < 3; c++) { FB[6 * i + c] = S[c] / N[0]; FB[6 * i + 3 + c] = S[3 + c] / N[1]; df += (FB[6 * i + c] - FB[6 * i + 3 + c]) ** 2; } kind[i] = df < 60 ? (M[i] ? 1 : 0) : 2; }
  for (let y = 0; y < bh; y++) { const ny = Math.min(h - 1, Math.floor((y + Y0 + 0.5) * h / H)); for (let x = 0; x < bw; x++) {
    const i = ny * w + Math.min(w - 1, Math.floor((x + X0 + 0.5) * w / W)); if (!kind[i]) continue; let e = 1e9; for (const [p, q] of edge) e = Math.min(e, ((x + X0 + 0.5 - p[0]) * q[0] + (y + Y0 + 0.5 - p[1]) * q[1]) * -sg); if (e <= -0.5) continue;
    const o = 4 * (y * bw + x); let v; if (kind[i] === 1) { const t = tone(LIN[full[o]], LIN[full[o + 1]], LIN[full[o + 2]]); v = 1 - step(0.05, 0.1, Math.hypot(t[0] - rt[0], t[1] - rt[1])); }
    else { const l = x ? o - 4 : o, r = x < bw - 1 ? o + 4 : o, u = y ? o - 4 * bw : o, z = y < bh - 1 ? o + 4 * bw : o; let a = 0, b = 0; for (let c = 0; c < 3; c++) { const B = FB[6 * i + 3 + c], D = FB[6 * i + c] - B; a += ((2 * full[o + c] + full[l + c] + full[r + c] + full[u + c] + full[z + c]) / 6 - B) * D; b += D * D; } v = step(0.12, 0.88, a / b); } A[y * bw + x] = 255 * v * clamp(e + 0.5, 0, 1);
  } } return { x: X0, y: Y0, w: bw, h: bh, a: A, ref };
}
/* a copy of the photo with the wall in another colour; every shadow and every sunny spot on it stays */
export function paintWall(canvas, m, hex) {
  const c = el('canvas', '', { width: canvas.width, height: canvas.height }), g = c.getContext('2d'); g.drawImage(canvas, 0, 0); if (!m || !hex) return c; const I = canvas.getContext('2d').getImageData(m.x, m.y, m.w, m.h), d = I.data, K = [1, 3, 5].map((i, k) => LIN[parseInt(hex.slice(i, i + 2), 16)] / Math.max(0.004, m.ref[k])), T = K.map(k => { const t = new Uint8Array(256); for (let i = 0; i < 256; i++) { let v = LIN[i] * k; if (v > 0.8) v = 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)); t[i] = ENC[Math.min(4095, Math.round(v * 4095))]; } return t; });
  for (let i = 0; i < m.a.length; i++) { const a = m.a[i]; if (!a) continue; const o = 4 * i; for (let q = 0; q < 3; q++) d[o + q] += (T[q][d[o + q]] - d[o + q]) * a / 255; } g.putImageData(I, m.x, m.y); return c;
}
/* how light and how warm the photo is, for the light on the furniture */
export function mood(canvas) { const n = 32, c = el('canvas', '', { width: n, height: n }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += LIN[d[i + k]] / (n * n); const l = 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]; return { bright: clamp(0.66 + l * 1.15, 0.55, 1.3), warm: s.map(v => clamp(1 + (v / (l || 1) - 1) * 0.3, 0.88, 1.12)) }; }

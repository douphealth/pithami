// Corners and edges near a finger, out of the photo itself, for "measure something": a finger is never as exact as the corner of the table it means.
//   const E = edges(canvas); E.near(x, y, reach) → { x, y, on: 'corner' | 'edge' | null }, all in dots of the photo
// Gentle: only what is clearly there pulls, the nearer the stronger; everything else stays where the finger is.
const SIDE = 1200; // longer side of the copy that is looked at

export function edges(canvas) {
  const k = Math.min(1, SIDE / Math.max(canvas.width, canvas.height)), w = Math.max(8, Math.round(canvas.width * k)), h = Math.max(8, Math.round(canvas.height * k)), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, n = w * h, L = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  // light, and two colours: a brown table on a grey floor of the same brightness has an edge too
  for (let i = 0, j = 0; i < n; i++, j += 4) { const r = d[j], e = d[j + 1], b = d[j + 2]; L[0][i] = 0.3 * r + 0.59 * e + 0.11 * b; L[1][i] = (r - e) * 0.6; L[2][i] = ((r + e) / 2 - b) * 0.45; }
  return make(L, w, h, k);
}
/** the same out of three layers of numbers (for tests without a page) */
export function make(L, w, h, k = 1) {
  const n = w * h, gx = new Float32Array(n), gy = new Float32Array(n), m = new Float32Array(n), H = new Uint32Array(256);
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { let best = 0; for (const a of L) { const p = a[i + 1 - w] - a[i - 1 + w], q = a[i + 1 + w] - a[i - 1 - w], X = (3 * (p + q) + 10 * (a[i + 1] - a[i - 1])) / 32, Y = (3 * (q - p) + 10 * (a[i + w] - a[i - w])) / 32, M = X * X + Y * Y; if (M > best) { best = M; gx[i] = X; gy[i] = Y; } } m[i] = Math.sqrt(best); H[Math.min(255, m[i] * 4 | 0)]++; }
  // what counts as an edge in this photo: stronger than three quarters of it, and stronger than noise
  let s = 0, q = 0; while (s < n * 0.75 && q < 255) s += H[q++]; const low = Math.min(12, Math.max(2.5, q / 4 * 1.6)), clampi = (v, a, b) => v < a ? a : v > b ? b : v;
  /** how much of a corner one dot is: the smaller of the two strengths of change around it (Shi and Tomasi) */
  const corner = (x, y) => { let a = 0, b = 0, c = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const p = (y + j) * w + x + i, u = 1 - (i * i + j * j) / 32; a += u * gx[p] * gx[p]; b += u * gx[p] * gy[p]; c += u * gy[p] * gy[p]; } return Math.sqrt(Math.max(0, (a + c - Math.sqrt((a - c) ** 2 + 4 * b * b)) / 2) / 26); };
  return {
    w, h, low, near(X, Y, reach) {
      const x = X * k, y = Y * k, R = clampi(reach * k, 3, 26), x0 = clampi(Math.ceil(x - R), 5, w - 6), x1 = clampi(Math.floor(x + R), 5, w - 6), y0 = clampi(Math.ceil(y - R), 5, h - 6), y1 = clampi(Math.floor(y + R), 5, h - 6); let best = null, top = 0;
      for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) { const e = Math.hypot(u + 0.5 - x, v + 0.5 - y); if (e > R || m[v * w + u] < low * 0.7) continue; const c = corner(u, v); if (c < low * 0.55) continue; const s = Math.min(c, low * 5) * (1 - 0.75 * (e / R) ** 2); if (s > top) { top = s; best = [u, v]; } }
      if (best) { // the middle of the corner, finer than a dot: where the lines of change around it meet
        let a = 0, b = 0, c = 0, p = 0, q = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const u = best[0] + i, v = best[1] + j, t = v * w + u, f = 1 - (i * i + j * j) / 40, A = f * gx[t] * gx[t], B = f * gx[t] * gy[t], C = f * gy[t] * gy[t]; a += A; b += B; c += C; p += A * i + B * j; q += B * i + C * j; } const D = a * c - b * b; let i = 0, j = 0; if (D > 1e-3 * (a + c) ** 2) { i = (c * p - b * q) / D; j = (a * q - b * p) / D; } if (Math.hypot(i, j) > 4) i = j = 0; return { x: (best[0] + i + 0.5) / k, y: (best[1] + j + 0.5) / k, on: 'corner' }; }
      // no corner: across to the nearest clear edge, the place along it stays the finger's
      let edge = null; top = 0; const R2 = R * 0.8; for (let v = Math.ceil(clampi(y - R2, 2, h - 3)); v <= Math.min(h - 3, y + R2); v++) for (let u = Math.ceil(clampi(x - R2, 2, w - 3)); u <= Math.min(w - 3, x + R2); u++) { const i = v * w + u, M = m[i]; if (M < low) continue; const nx = gx[i] / M, ny = gy[i] / M, ox = u + 0.5 - x, oy = v + 0.5 - y, along = Math.abs(-ox * ny + oy * nx); if (along > 1.2) continue; const across = ox * nx + oy * ny; if (Math.abs(across) > R2) continue; const l = m[i - Math.round(nx) - Math.round(ny) * w], r = m[i + Math.round(nx) + Math.round(ny) * w]; if (M < l || M < r) continue; const e = l + r - 2 * M, fine = e < 0 ? clampi((l - r) / e / 2, -0.5, 0.5) : 0, s = Math.min(M, low * 4) * (1 - 0.7 * (Math.abs(across) / R2) ** 2); if (s > top) { top = s; edge = [x + nx * (across + fine), y + ny * (across + fine)]; } }
      return edge ? { x: edge[0] / k, y: edge[1] / k, on: 'edge' } : { x: X, y: Y, on: null };
    }
  };
}

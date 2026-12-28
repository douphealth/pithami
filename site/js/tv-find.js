/* A TV in the photo is a ruler that hangs there already: everybody knows the size written on its box. This finds the screen by itself, so that the person only says the size.
   Everything is plain arithmetic on what the phone already has (the names of the nets, the photo, the camera of the room), on the device, no network.
     edges(lab, W, H, pix)   the four corners of the screen in the photo: { tl, tr, bl, br, wide, high, sure } or null. Places are [u, v] from 0 to 1.
     raw(v, room, e)         how high the screen is in the room as it was read: { raw, own, wall, a, b }, a and b the ends of an upright line down its middle.
                             The true height over raw is how much larger the room really is.
   The height is asked, not the width: a screen that is turned away looks narrower, but never lower. (Tried on a real living room, lab notes in NOTES.md: the width read
   through the net came out 4 to 12 parts in 100 off depending on how the turn was taken, the height 1 to 4.) */
import { ray, shell } from './view.js';

export const TV = 89; // "television receiver" in the names of the nets (ADE20K, from 0)
const med = L => { const a = Array.from(L).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };

/** the largest patch of screen in the names: { n, x0, y0, x1, y1 } in dots of the names, null if there is none */
export function patch(lab, W, H) {
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H); let best = null;
  for (let s = 0; s < W * H; s++) {
    if (lab[s] !== TV || seen[s]) continue; let top = 0, n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; stack[top++] = s; seen[s] = 1;
    while (top) { const i = stack[--top], x = i % W, y = (i / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && lab[i - 1] === TV && !seen[i - 1]) { seen[i - 1] = 1; stack[top++] = i - 1; } if (x < W - 1 && lab[i + 1] === TV && !seen[i + 1]) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y > 0 && lab[i - W] === TV && !seen[i - W]) { seen[i - W] = 1; stack[top++] = i - W; } if (y < H - 1 && lab[i + W] === TV && !seen[i + W]) { seen[i + W] = 1; stack[top++] = i + W; } }
    if (!best || n > best.n) best = { n, x0, y0, x1, y1 };
  }
  return best;
}

/* The names smear: a shadow beside the screen and the sound bar below it are "TV" too. The rim itself is found in the photo: the one straight line near each side of the patch
   across which the light changes the same way along its whole length. A line inside the programme changes only here and there, and the median forgets it. */
function line(G, gw, gh, upright, lo, hi, a, b, slopes) {
  let best = null; const n = Math.max(8, Math.round(b - a)), L = new Float32Array(n);
  for (const k of slopes) for (let c = lo; c <= hi; c += 0.5) {
    let ok = true; for (let i = 0; i < n; i++) { const t = a + (b - a) * (i + 0.5) / n, o = c + k * (t - (a + b) / 2), x = upright ? o : t, y = upright ? t : o, xi = Math.round(x), yi = Math.round(y); if (xi < 1 || yi < 1 || xi > gw - 2 || yi > gh - 2) { ok = false; break; } L[i] = upright ? G[yi * gw + xi + 1] - G[yi * gw + xi - 1] : G[(yi + 1) * gw + xi] - G[(yi - 1) * gw + xi]; }
    if (!ok) continue; const m = Math.abs(med(L)); if (!best || m > best.m) best = { m, c, k };
  }
  return best;
}
/* a window of the photo in grey, a little smoothed: gw × gh dots from (X0, Y0), s window dots for each dot of the photo */
function grey(pix, X0, Y0, s, gw, gh) {
  const raw = new Float32Array(gw * gh), d = pix.data; for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const px = Math.min(pix.w - 1, Math.floor(X0 + (x + 0.5) / s)), py = Math.min(pix.h - 1, Math.floor(Y0 + (y + 0.5) / s)), i = (py * pix.w + px) * 4; raw[y * gw + x] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
  const G = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let q = 0, c = 0; for (let j = Math.max(0, y - 1); j <= Math.min(gh - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(gw - 1, x + 1); i++) { q += raw[j * gw + i]; c++; } G[y * gw + x] = q / c; }
  return G;
}
/* how far down a side of the screen goes: the edge is followed from where it was found until it is no longer there. A news banner does not end the side of a screen,
   and the sound bar below is not as wide. → the row where it ends, or NaN if it runs out of the window */
function follow(G, gw, gh, side, rm, ra, rb, most) {
  const at = y => { const x = Math.round(side.c + side.k * (y - rm)); let m = 0; for (let dx = -2; dx <= 2; dx++) { const i = x + dx; if (i < 1 || i > gw - 2) continue; m = Math.max(m, Math.abs(G[y * gw + i + 1] - G[y * gw + i - 1])); } return m; };
  const ref = []; for (let y = Math.round(ra); y < rb; y++) ref.push(at(y)); const r = med(ref), win = Math.max(4, Math.round(0.035 * most)), end = Math.min(gh - 1, Math.round(ra + most));
  for (let y = Math.round(rb); y + win <= end; y++) { const L = []; for (let q = y; q < y + win; q++) L.push(at(q)); if (med(L) < 0.3 * r) return y + win / 2; }
  return NaN;
}
/** pix: { data: RGBA, w, h }, the photo at any size. → { tl, tr, bl, br, wide, high: the upper edge and the sides in dots of pix, sure: 0…1 } or null */
export function edges(lab, W, H, pix) {
  const p = patch(lab, W, H); if (!p) return null; const bw = p.x1 - p.x0 + 1, bh = p.y1 - p.y0 + 1;
  /* too small to measure on, cut by the side of the photo, or not the shape of a screen */ if (p.n < W * H * 0.0012 || bw < 14 || bh < 8 || p.x0 < 2 || p.y0 < 2 || p.x1 > W - 3 || p.y1 > H - 3 || p.n < 0.5 * bw * bh) return null;
  // a window of the photo around the patch, in grey, at most 260 dots wide
  const kx = pix.w / W, ky = pix.h / H, m = 0.2, X0 = Math.max(0, (p.x0 - m * bw) * kx), X1 = Math.min(pix.w, (p.x1 + 1 + m * bw) * kx), Y0 = Math.max(0, (p.y0 - m * bh) * ky), Y1 = Math.min(pix.h, (p.y1 + 1 + 0.35 * bh) * ky), s = Math.min(1, 260 / (X1 - X0)), gw = Math.round((X1 - X0) * s), gh = Math.round((Y1 - Y0) * s); if (gw < 30 || gh < 16) return null;
  const G = grey(pix, X0, Y0, s, gw, gh);
  // the patch in the window
  const wx = x => (x * kx - X0) * s, wy = y => (y * ky - Y0) * s, L0 = wx(p.x0), R0 = wx(p.x1 + 1), T0 = wy(p.y0), B0 = wy(p.y1 + 1), w = R0 - L0, hh = B0 - T0;
  const steep = [], flat = []; for (let k = -0.15; k <= 0.1501; k += 0.015) steep.push(k); for (let k = -0.3; k <= 0.3001; k += 0.015) flat.push(k);
  // the sides: looked for in the upper part, above whatever stands below the screen
  const ra = T0 + 0.2 * hh, rb = T0 + 0.62 * hh, left = line(G, gw, gh, true, L0 - 0.1 * w, L0 + 0.4 * w, ra, rb, steep), right = line(G, gw, gh, true, R0 - 0.4 * w, R0 + 0.1 * w, ra, rb, steep); if (!left || !right) return null;
  const rm = (ra + rb) / 2, xl = left.c, xr = right.c, sw = xr - xl; if (sw < 0.45 * w) return null;
  const ca = xl + 0.15 * sw, cb = xr - 0.15 * sw, cm = (ca + cb) / 2, top = line(G, gw, gh, false, T0 - 0.12 * hh, T0 + 0.3 * hh, ca, cb, flat); if (!top) return null;
  // where an edge across meets a side: x = side.c + side.k (y − rm), y = e.c + e.k (x − cm)
  const meet = (e, side) => { const y = (e.c + e.k * (side.c - side.k * rm - cm)) / (1 - e.k * side.k); return [side.c + side.k * (y - rm), y]; }, A = meet(top, left), B = meet(top, right);
  // the lower corners: where the sides end, and then the edge between them if it shows
  const yl = follow(G, gw, gh, left, rm, ra, rb, 1.1 * sw + ra - A[1]), yr = follow(G, gw, gh, right, rm, ra, rb, 1.1 * sw + ra - B[1]); if (!(yl > 0 && yr > 0)) return null;
  let C = [left.c + left.k * (yl - rm), yl], E = [right.c + right.k * (yr - rm), yr]; const k0 = (E[1] - C[1]) / (E[0] - C[0]), near = []; for (let k = k0 - 0.06; k <= k0 + 0.0601; k += 0.015) near.push(k);
  const c0 = C[1] + k0 * (cm - C[0]), low = line(G, gw, gh, false, c0 - 0.05 * sw, c0 + 0.05 * sw, ca, cb, near), fine = !!low && low.m > 0.3 * top.m; if (fine) { C = meet(low, left); E = meet(low, right); }
  const hl = C[1] - A[1], hr = E[1] - B[1], wide = Math.hypot(B[0] - A[0], B[1] - A[1]), ratio = (hl + hr) / 2 / wide;
  /* no screen is that shape, however it is turned (16 to 9 is 0.56), and its two sides are nearly as high as each other */ if (!(ratio > 0.45 && ratio < 1.05) || Math.abs(Math.log(hl / hr)) > 0.25) return null;
  /* how plain the rim is: the weakest of the edges against the whole range of light in the window */ let lo = 255, hi = 0; for (const v of G) { if (v < lo) lo = v; if (v > hi) hi = v; } const sure = Math.min(1, Math.min(left.m, right.m, top.m) / Math.max(12, 0.25 * (hi - lo))) * (fine ? 1 : 0.6);
  const out = q => [(X0 + q[0] / s) / pix.w, (Y0 + q[1] / s) / pix.h]; return { tl: out(A), tr: out(B), bl: out(C), br: out(E), wide: wide / s, high: (hl + hr) / 2 / s, sure };
}

/** How high the screen is in the room as it stands (v and room in the same scale; e: what edges() found). At each side the net says how far the screen is, and an upright
    edge of that height at that distance is so many cm, whichever way the screen is turned. The two sides are asked apart and must agree.
    own: what that leaves in doubt, in parts. A screen on a wall the plan knows is as sure as that wall, any other as any thing in the room (the numbers of view.js) */
export function raw(v, room, e) {
  if (!v.dep || !e) return null; const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], at = (f, g) => mix(mix(e.tl, e.tr, f), mix(e.bl, e.br, f), g), S = [];
  const far = f0 => { const L = []; for (let i = 0; i < 4; i++) for (let j = 1; j < 8; j++) { const [u, w] = at(f0 + i * 0.05, j / 8); if (u < 0 || w < 0 || u >= 1 || w >= 1) continue; const dep = v.dep[Math.floor(w * v.dh) * v.dw + Math.floor(u * v.dw)]; if (!(dep > 5)) continue; const D = ray(v, u, w); L.push(dep * Math.hypot(D[0], D[1])); const q = room && shell(v, room.poly, room.h, u, w); if (q && typeof q.what === 'number' && q.s < 3000) S.push(Math.log(dep / q.s)); } return L.length > 12 ? med(L) : NaN; };
  /* an upright edge between two dots of the photo, so far away along the floor */ const tall = (a, b, rho) => { const A = ray(v, a[0], a[1]), B = ray(v, b[0], b[1]); return rho * (A[2] / Math.hypot(A[0], A[1]) - B[2] / Math.hypot(B[0], B[1])); };
  const hl = tall(e.tl, e.bl, far(0.08)), hr = tall(e.tr, e.br, far(0.77)); if (!(hl > 5 && hr > 5)) return null; const apart = Math.abs(Math.log(hl / hr)); /* the two sides of one screen */ if (apart > 0.12) return null;
  const off = S.length > 20 ? med(S) : NaN, wall = Math.abs(off) < 0.08, len = Math.sqrt(hl * hr) * (wall ? Math.exp(-0.7 * off) : 1), pxh = Math.hypot((e.bl[0] - e.tl[0]) * v.w, (e.bl[1] - e.tl[1]) * v.h);
  return { raw: len, own: Math.hypot(wall ? 0.12 : 0.3, 3 / Math.max(20, pxh), apart / 2), wall, a: at(0.5, 0), b: at(0.5, 1) };
}

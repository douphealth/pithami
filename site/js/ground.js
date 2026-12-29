/* Where the floor is, for a phone that knows its place in the real room (WebXR). Three ways, the surest one first:
     1. level surfaces that the phone finds by itself                         .add(y, now)
        It makes them out by their pattern. A plain floor, a dark rug or a floor full of furniture gives none, however long somebody waits.
     2. the depth of the whole picture, where the phone can tell it           .depth(get, P, M, now)
        The lowest level places of all that is seen, wherever the phone points.
     3. the phone itself, stood on the floor                                  .body(M, now), .touch(at)
        This needs no pattern and no light, so nobody is ever left waiting.
   Metres of the phone, y up. No page in here. */

/* a surface that was seen often enough. A table is higher, so it never wins for long */
export class Floor {
  constructor() { this.s = []; }
  add(y, t) { this.s.push([y, t]); if (this.s.length > 900) this.s.splice(0, 300); this.v = undefined; }
  get y() { // metres, or null while unsure
    if (this.v !== undefined) return this.v; const a = this.s.slice().sort((p, q) => p[0] - q[0]), need = Math.max(14, a.length * 0.05); this.v = null; for (let i = 0; i < a.length; i++) { let j = i; while (j < a.length && a[j][0] - a[i][0] < 0.05) j++; if (j - i < need) continue; const c = a.slice(i, j), t = c.map(q => q[1]); if (Math.max(...t) - Math.min(...t) < 350) continue; this.v = c[c.length >> 1][0]; break; } return this.v;
  }
}

const { min, max, abs, floor, round } = Math, med = a => { const b = a.slice().sort((p, q) => p - q); return b[b.length >> 1]; };
/* one square of the floor, metres; how many squares make a floor (a third of a square metre); how thick the layer may be; a table that is seen together with a floor is at least this much higher */
const CELL = 0.15, CELLS = 14, THICK = 0.07;

/** level places in one picture with depth → [[x, y, z] …]. get(u, v): metres straight ahead at a place of the picture (0 to 1, from the upper left corner), 0: not known. P: projection, M: place of the lens, both as WebXR gives them */
export function level(get, P, M, rows = 26) {
  const nx = max(8, round(rows * P[5] / P[0])), ny = rows, Q = new Array(nx * ny), at = (i, j) => Q[j * nx + i];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = (i + 0.5) / nx, v = (j + 0.5) / ny, d = get(u, v); if (!(d > 0.25 && d < 5.5)) continue; const x = (2 * u - 1 + P[8]) * d / P[0], y = (1 - 2 * v + P[9]) * d / P[5]; Q[j * nx + i] = [M[0] * x + M[4] * y - M[8] * d + M[12], M[1] * x + M[5] * y - M[9] * d + M[13], M[2] * x + M[6] * y - M[10] * d + M[14], d]; }
  const L = []; for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = at(i, j), a = at(i - 1, j), b = at(i + 1, j), e = at(i, j - 1), f = at(i, j + 1); if (!c || !a || !b || !e || !f || M[13] - c[1] < 0.35) continue;
    /* the lean of the little cross, across and up and down: a wall goes up between two dots, a floor goes on */
    const g = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], h = [f[0] - e[0], f[1] - e[1], f[2] - e[2]], n = [g[1] * h[2] - g[2] * h[1], g[2] * h[0] - g[0] * h[2], g[0] * h[1] - g[1] * h[0]], l = Math.hypot(...n); if (!(l > 1e-6) || abs(n[1]) / l < 0.93) continue;
    if (max(abs(a[1] - c[1]), abs(b[1] - c[1]), abs(e[1] - c[1]), abs(f[1] - c[1])) > 0.02 + 0.03 * c[3]) continue; L.push(c);
  } return L;
}

/** what the depth of many pictures says together. Every square of the room has one vote, so that looking long at one place says no more than looking briefly */
export class Levels {
  constructor() { this.cells = new Map(); this.n = 0; this.t0 = 0; this.say = []; this.v = null; }
  add(get, P, M, now) {
    const L = level(get, P, M); if (!this.n++) this.t0 = now; for (const [x, y, z] of L) { const k = floor(x / CELL) + ',' + floor(z / CELL), c = this.cells.get(k) || []; c.push(y); if (c.length > 24) c.splice(0, 8); this.cells.set(k, c); } if (this.cells.size > 4000) this.cells.clear();
    const y = this.lowest(); this.say.push(y); if (this.say.length > 6) this.say.shift(); const S = this.say.filter(v => v !== null); this.v = this.n > 5 && now - this.t0 > 900 && S.length > 4 && max(...S) - min(...S) < 0.05 ? med(S) : null; return L;
  }
  /* the lowest layer that is wide enough. A few dots below it are noise, or a mirror in a shiny floor */
  lowest() { const H = []; for (const c of this.cells.values()) if (c.length > 1) H.push(med(c)); H.sort((a, b) => a - b); const need = max(CELLS, H.length * 0.06); for (let i = 0, j = 0; i < H.length; i++) { while (j < H.length && H[j] - H[i] < THICK) j++; if (j - i < need) continue; /* the fullest layer from here on upwards by a hand's breadth is the floor: below it lie only the misses */ let a = i, b = j; for (let p = i, q = j; p < H.length && H[p] - H[i] < 0.12; p++) { while (q < H.length && H[q] - H[p] < THICK) q++; if (q - p > b - a) { a = p; b = q; } } return H[(a + b) >> 1]; } return null; }
  get y() { return this.v; }
}

/* the body of a phone round its lens, metres: down to its lower edge, up to its upper edge, to the sides, to the glass. Phones differ by a centimetre or so */
const BODY = { down: 0.135, up: 0.025, side: 0.04, front: 0.008 };
/** height of the lowest point of the phone. turn: how far the picture is turned against the phone, degrees */
export function lowest(M, turn = 0) { const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), r = M[1] * c + M[5] * s, u = M[5] * c - M[1] * s, b = M[9]; return M[13] + min(-u * BODY.down, u * BODY.up) - abs(r) * BODY.side + min(0, b * BODY.front); }

/* metres: a surface this far below a phone in the hand is no table any more */
const HIGH = 1.25;
/** cm: how far off a floor may be that was found in each way */
export const DOUBT = { plane: 1, touch: 1.6, depth: 3 };
export class Ground extends Floor {
  constructor() { super(); this.levels = new Levels(); this.low = []; this.peak = -1e9; this.touched = null; this.last = -1e9; }
  /** the depth of a picture, a few times a second and only as long as it is needed → the level places in it, or null */
  depth(f, view, now) {
    const p = super.y; if (now - this.last < 180 || this.touched !== null || p !== null && this.peak - p > HIGH || !f.getDepthInformation) return null; this.last = now; let d = null; try { d = f.getDepthInformation(view); } catch { return null; /* was not granted */ } if (!d || !d.getDepthInMeters) return null;
    return this.levels.add((u, v) => { try { return d.getDepthInMeters(u, v); } catch { return 0; } }, view.projectionMatrix, view.transform.matrix, now);
  }
  /** where the phone itself is */
  body(M, now, turn) { this.peak = max(this.peak, M[13]); this.low.push([now, lowest(M, turn)]); if (this.low.length > 160) this.low.splice(0, 60); }
  /** the phone stands on the floor: → 'ok' | 'moved' | 'high' (it was never brought down) | 'lost'. at: when the finger came down; what counts is the moment before it */
  touch(at, again) { const S = this.low.filter(q => q[0] > at - 520 && q[0] < at - 20).map(q => q[1]); if (S.length < 4) return 'lost'; if (max(...S) - min(...S) > 0.05) return 'moved'; const y = med(S); if (this.peak - y < (again ? 0.35 : 0.65)) return 'high'; this.touched = y; return 'ok'; }
  get y() { const p = super.y, t = this.touched, d = this.levels.y; if (t !== null) return p !== null && p < t + 0.05 && p > t - 0.25 ? p : t; return this.deep(p, d) ? d : p; }
  /* a found surface that is as high as a table, and something wide below it: that is the floor */
  deep(p, d) { return p === null || d !== null && d < p - 0.12 && this.peak - p < HIGH && this.peak - d < 1.85; }
  /** 'touch' | 'plane' | 'depth' | '' */
  get how() { const p = super.y, d = this.levels.y; return this.touched !== null ? 'touch' : !this.deep(p, d) ? 'plane' : d !== null ? 'depth' : ''; }
}

/** what a session is asked for. Depth is only wished for; a browser that stumbles over the wish is asked again without it. CALL IT DIRECTLY IN THE TAP */
export function request(o, xr = navigator.xr) {
  const more = { ...o, optionalFeatures: [...(o.optionalFeatures || []), 'depth-sensing'], depthSensing: { usagePreference: ['cpu-optimized'], dataFormatPreference: ['luminance-alpha', 'float32'] } }; let p; try { p = xr.requestSession('immersive-ar', more); } catch (e) { p = Promise.reject(e); }
  return Promise.resolve(p).catch(e => { if (e && (e.name === 'TypeError' || e.name === 'NotSupportedError')) return xr.requestSession('immersive-ar', o); throw e; });
}
/** two more lines into the room besides the one in the middle: downwards, so that the floor is met while the phone looks at the furniture */
export async function probes(s, eye) { const L = []; if (typeof XRRay === 'function') for (const d of [{ x: 0, y: -0.75, z: -1, w: 0 }, { x: 0, y: -1, z: -0.25, w: 0 }]) try { L.push(await s.requestHitTestSource({ space: eye, offsetRay: new XRRay({ x: 0, y: 0, z: 0, w: 1 }, d) })); } catch { /* one line less */ } return L; }

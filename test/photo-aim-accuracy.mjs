/* Targeted end-to-end regression suite for:
   1. Photo-to-3D 8-chair dining table reconstruction (occluded far chairs, no fake 4 chairs, placement & colors)
   2. Unwarped depth corr preservation on corner-review boxed() path
   3. Hold-mode (metric: false) multi-cue room scale recovery vs hardcoded 150 cm lock
   4. JPEG EXIF focal-length fallback (FocalLength + FocalPlaneResolution when 0xA405 is absent)
   5. Aiming steady() outlier trimming & bestFit() indoor magnetic distortion resilience
   Run: node test/photo-aim-accuracy.mjs */
import assert from 'node:assert/strict';
import { lift, paint, frames } from '../site/js/things.js';
import { settle } from '../site/js/settle.js';
import { clean } from '../site/js/share-code.js';
import { tracked } from '../site/js/cam-room.js';
import { photo } from '../site/js/scan-photo.js';
import { exif } from '../site/js/three/pixels.js';
import * as AG from '../site/js/aim-geo.js';

let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };
const RAD = Math.PI / 180;

/* ---------- Helper: ray-cast a synthetic 3D room with axis-aligned boxes ---------- */
function renderRoom({ W, D, H, cam, look, fx, fy, dw, dh, boxes3d, doors = [] }) {
  // World coords matching view.js: x right (0..W), y down plan (0..D), z up (0..H)
  const f = [look[0] - cam[0], look[1] - cam[1], look[2] - cam[2]];
  const fl = Math.hypot(...f); const fwd = f.map(v => v / fl);
  // right = fwd × up(0,0,1)
  let rx = fwd[1], ry = -fwd[0], rl = Math.hypot(rx, ry) || 1;
  const right = [rx / rl, ry / rl, 0];
  // up = right × fwd (check z > 0)
  let ux = right[1] * fwd[2] - right[2] * fwd[1], uy = right[2] * fwd[0] - right[0] * fwd[2], uz = right[0] * fwd[1] - right[1] * fwd[0];
  if (uz < 0) { ux = -ux; uy = -uy; uz = -uz; }
  const up = [ux, uy, uz];
  // view.js ray: D = [R[0]*a + R[1]*b + R[2], R[3]*a + R[4]*b + R[5], R[6]*a + R[7]*b + R[8]]
  const R = [right[0], up[0], fwd[0], right[1], up[1], fwd[1], right[2], up[2], fwd[2]];
  const dep = new Float32Array(dw * dh), lab = new Uint8Array(dw * dh), rgba = new Uint8ClampedArray(dw * dh * 4);
  const hitAABB = (o, d, b) => {
    let t0 = 0.01, t1 = 1e9;
    for (let i = 0; i < 3; i++) {
      const lo = b.min[i], hi = b.max[i];
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) return null; }
      else { let a = (lo - o[i]) / d[i], c = (hi - o[i]) / d[i]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return null; }
    }
    return t0;
  };
  for (let py = 0; py < dh; py++) for (let px = 0; px < dw; px++) {
    const u = (px + 0.5) / dw, v = (py + 0.5) / dh;
    const a = (u - 0.5) / fx, b = (0.5 - v) / fy;
    const d = [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]];
    let bestT = 1e9, bestLab = 0, bestRgb = [235, 232, 226];
    // Room planes: floor z=0 (3), ceiling z=H (5), walls x=0,W / y=0,D (0)
    if (d[2] < -1e-6) { const t = -cam[2] / d[2]; if (t > 1 && t < bestT) { bestT = t; bestLab = 3; bestRgb = [185, 165, 138]; } }
    if (d[2] > 1e-6) { const t = (H - cam[2]) / d[2]; if (t > 1 && t < bestT) { bestT = t; bestLab = 5; bestRgb = [245, 245, 243]; } }
    for (const [axis, val, wallIdx] of [[1, 0, 0], [0, W, 1], [1, D, 2], [0, 0, 3]]) {
      if (Math.abs(d[axis]) < 1e-6) continue;
      const t = (val - cam[axis]) / d[axis];
      if (t > 1 && t < bestT) {
        const hx = cam[0] + d[0] * t, hy = cam[1] + d[1] * t, hz = cam[2] + d[2] * t;
        if (hx >= -0.5 && hx <= W + 0.5 && hy >= -0.5 && hy <= D + 0.5 && hz >= -0.5 && hz <= H + 0.5) {
          bestT = t; bestLab = 0; bestRgb = [238, 236, 230];
          for (const dr of doors) if (dr.wall === wallIdx) {
            const along = wallIdx === 0 ? hx : wallIdx === 1 ? hy : wallIdx === 2 ? W - hx : D - hy;
            if (along >= dr.at && along <= dr.at + dr.w && hz >= 0 && hz <= dr.h) { bestLab = 14; bestRgb = [150, 120, 95]; }
          }
        }
      }
    }
    for (const bx of boxes3d) {
      const t = hitAABB(cam, d, bx);
      if (t !== null && t < bestT) { bestT = t; bestLab = bx.lab; bestRgb = bx.rgb; }
    }
    // Depth in view.js is forward Z (along fwd, which equals t since d is unnormalized with d·fwd = 1!)
    dep[py * dw + px] = bestT;
    lab[py * dw + px] = bestLab;
    const o = 4 * (py * dw + px);
    rgba[o] = bestRgb[0]; rgba[o + 1] = bestRgb[1]; rgba[o + 2] = bestRgb[2]; rgba[o + 3] = 255;
  }
  const projectBox = bx => {
    let u0 = 1, v0 = 1, u1 = 0, v1 = 0;
    for (const x of [bx.min[0], bx.max[0]]) for (const y of [bx.min[1], bx.max[1]]) for (const z of [bx.min[2], bx.max[2]]) {
      const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2];
      const k = R[2] * dx + R[5] * dy + R[8] * dz;
      if (k <= 5) continue;
      const u = 0.5 + (R[0] * dx + R[3] * dy + R[6] * dz) / k * fx;
      const v = 0.5 - (R[1] * dx + R[4] * dy + R[7] * dz) / k * fy;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    return [Math.max(0, u0), Math.max(0, v0), Math.min(1, u1), Math.min(1, v1)];
  };
  return {
    v: { p: cam, R, fx, fy, dw, dh, W: dw, H: dh, dep, lab, w: dw, h: dh },
    pix: { data: rgba, w: dw, h: dh },
    projectBox
  };
}

/* ==========================================================================
   1. 8-CHAIR DINING TABLE PHOTO-TO-3D RECONSTRUCTION
   ========================================================================== */
{
  const room = { poly: [[0, 0], [520, 0], [520, 440], [0, 440]], h: 270 };
  const tableBox = { name: 'table', min: [155, 165, 0], max: [365, 255, 75], lab: 15, rgb: [120, 74, 42] }; // 210x90x75 walnut
  // 8 dining chairs (44x44x86): 3 near side, 3 far side (partially occluded behind table), 2 ends
  // Chair seats are ~45cm, backrests rise to 88cm so far chairs show backrest clearly above 75cm tabletop
  const chairSpecs = [
    // 3 near side (y = 264..308)
    { cx: 192, cy: 286, score: 0.72 },
    { cx: 260, cy: 286, score: 0.76 },
    { cx: 328, cy: 286, score: 0.71 },
    // 3 far side (y = 112..156, partially occluded by table from camera at y=420)
    { cx: 192, cy: 134, score: 0.21 },
    { cx: 260, cy: 134, score: 0.19 },
    { cx: 328, cy: 134, score: 0.22 },
    // 2 end chairs
    { cx: 126, cy: 210, score: 0.64 },
    { cx: 394, cy: 210, score: 0.62 }
  ];
  const chairBoxes = chairSpecs.map((c, idx) => ({
    name: 'c' + idx,
    min: [c.cx - 22, c.cy - 22, 0],
    max: [c.cx + 22, c.cy + 22, 88],
    lab: 19,
    rgb: [42, 118, 126],
    score: c.score,
    cx: c.cx,
    cy: c.cy
  }));
  const { v, pix, projectBox } = renderRoom({
    W: 520, D: 440, H: 270,
    cam: [260, 425, 165],
    look: [260, 210, 82],
    fx: 0.72, fy: 0.96,
    dw: 200, dh: 150,
    boxes3d: [tableBox, ...chairBoxes]
  });

  const tb2d = projectBox(tableBox);
  const dfineBoxes = [
    [...tb2d, 99, 0.88],
    ...chairBoxes.map(c => [...projectBox(c), 3, c.score])
  ];
  // Add a genuine near-duplicate detection on chair 0 (IoU > 0.85) — must still deduplicate to 8!
  const dup0 = projectBox(chairBoxes[0]);
  dfineBoxes.push([dup0[0] + 0.002, dup0[1] + 0.002, dup0[2] - 0.002, dup0[3] - 0.002, 3, 0.45]);

  // Verify frames() retains all 8 chairs + 1 table (including occluded softSeat chairs at 0.19-0.22) and drops the duplicate
  const fr = frames(dfineBoxes, 0.25);
  ok(fr.filter(c => c.sort === 'seat').length === 8, `frames() keeps all 8 distinct chairs (got ${fr.filter(c => c.sort === 'seat').length})`);

  const lifted = lift([{ v, boxes: dfineBoxes }], room);
  paint(lifted, pix, v.lab, v.W, v.H);

  const dining = lifted.find(i => i.kind === 'dining');
  const chairs = lifted.filter(i => i.kind === 'chair');
  ok(!!dining, 'dining table detected');
  ok(dining.seats === 0, `detected dining table must set seats=0 to prevent 4 hallucinated chairs (got ${dining.seats})`);
  ok(chairs.length === 8, `all 8 dining chairs preserved through lift() (got ${chairs.length})`);

  // Verify real extracted colors (brown table vs teal chairs)
  ok(/^#[0-9a-f]{6}$/i.test(dining.col), `table has extracted hex color (${dining.col})`);
  const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const [tr, tg, tb] = hexRgb(dining.col);
  ok(tr > tb + 15, `table color is warm brown (${dining.col})`);
  const coolChairs = chairs.filter(ch => { const [r, g, b] = hexRgb(ch.col); return g > r + 15 && b > r + 15; });
  ok(coolChairs.length >= 7, `extracted teal color preserved on chairs (${coolChairs.length}/8)`);

  // Verify every chair sits around the table (not collapsed onto table center) and survives settle() + clean()
  const settled = settle({ poly: room.poly, h: room.h, openings: [], items: lifted.map((it, idx) => ({ ...it, id: 'i' + idx, c: it.col.toUpperCase() })) });
  const chairsAfterSettle = settled.room.items.filter(i => i.kind === 'chair');
  const tableAfterSettle = settled.room.items.find(i => i.kind === 'dining');
  ok(chairsAfterSettle.length === 8, `all 8 chairs survive settle() without deletion (got ${chairsAfterSettle.length})`);
  ok(tableAfterSettle && tableAfterSettle.seats === 0, 'seats=0 survives settle()');

  // Verify clean() preserves seats: 0 and real extracted color c
  const cleaned = clean({ v: 2, id: 'r1', name: 'Dining', type: 'dining', poly: room.poly, h: room.h, openings: [], items: settled.room.items });
  ok(cleaned && cleaned.items.filter(i => i.kind === 'chair').length === 8, 'clean() preserves all 8 chairs');
  const cleanTable = cleaned.items.find(i => i.kind === 'dining');
  ok(cleanTable && cleanTable.seats === 0 && /^#[0-9A-F]{6}$/.test(cleanTable.c), `clean() preserves seats=0 and c=${cleanTable?.c}`);

  // Verify each of the 8 true chairs has a reconstructed chair nearby (< 55 cm)
  const unmatched = chairSpecs.filter(sp => !chairsAfterSettle.some(ch => Math.hypot(ch.x - sp.cx, ch.y - sp.cy) < 55));
  ok(unmatched.length === 0, `all 8 chairs placed near their true 3D positions (unmatched: ${unmatched.length})`);
}

/* ==========================================================================
   2. SCAN-PHOTO BOXED() CORR UNWARPING PRESERVATION
   ========================================================================== */
{
  const W = 400, D = 320, H = 260;
  const { v } = renderRoom({
    W, D, H,
    cam: [200, 290, 145],
    look: [200, 0, 130],
    fx: 0.78, fy: 1.04,
    dw: 120, dh: 90,
    boxes3d: []
  });
  // Warp raw depth down by exp(-0.22) (~0.8025x) and pass corr = [+0.22, 0, 0, 0]
  const rawDep = Float32Array.from(v.dep, z => (z / 100) * Math.exp(-0.22));
  const p = { lab: v.lab, W: v.W, H: v.H, dep: rawDep, dw: v.dw, dh: v.dh, w: 800, h: 600, f: 0.78, f0: 0.78, corr: [0.22, 0, 0, 0] };
  // Box matching 400x320x260 with camera at x=200, y=290 (d=290/145=2.0, a=b=200/145=1.379, c=115/145=0.793)
  const qBox = [Math.log(0.78), 0, -0.05, 0, Math.log(200 / 145), Math.log(200 / 145), Math.log(115 / 145), Math.log(290 / 145)];
  const rWith = photo(p, { box: qBox, unit: 145, behind: 0.25, fixed: true });
  const rWithout = photo({ ...p, corr: null }, { box: qBox, unit: 145, behind: 0.25, fixed: true });
  ok(rWith.ok && rWithout.ok, 'boxed() succeeds with and without corr');
  const mid = (45 * 120 + 60);
  const ratio = rWith.F.dep[mid] / rWithout.F.dep[mid];
  ok(Math.abs(ratio - Math.exp(0.22)) < 0.02, `boxed() applies corr unwarping to F.dep (ratio=${ratio.toFixed(3)}, expected ${Math.exp(0.22).toFixed(3)})`);
}

/* ==========================================================================
   3. CAM-ROOM HOLD-MODE MULTI-CUE SCALING (metric: false vs hardcoded 150 cm)
   ========================================================================== */
{
  const W = 400, D = 320, H = 265, trueEye = 115, assumedEye = 150;
  // Convert renderRoom frame (y down) to scan-geo frame (y ahead/up, z up):
  // Create 8 frames around the room at trueEye=115 cm, but pass f.p = [0, 0, 150] (hold-mode guess!)
  const makeCamFrame = (id, yawDeg) => {
    const yaw = yawDeg * RAD, el = -0.08;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ce = Math.cos(el), se = Math.sin(el);
    // scan-geo R: cols are camera right, camera up, camera forward in room (x right, y forward, z up)
    const fwd = [sy * ce, cy * ce, se];
    const right = [cy, -sy, 0];
    const up = [-sy * se, -cy * se, ce];
    const R = [right[0], up[0], fwd[0], right[1], up[1], fwd[1], right[2], up[2], fwd[2]];
    const dw = 96, dh = 128, fx = 0.78 * 128 / 96, fy = 0.78;
    const dep = new Float32Array(dw * dh), lab = new Uint8Array(dw * dh);
    const cam = [200, 160, trueEye];
    for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
      const a = ((x + 0.5) / dw - 0.5) / fx, b = (0.5 - (y + 0.5) / dh) / fy;
      const d = [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]];
      let t = 1e9, l = 0;
      if (d[2] < -1e-6) { const s = -cam[2] / d[2]; if (s > 1 && s < t) { t = s; l = 3; } }
      if (d[2] > 1e-6) { const s = (H - cam[2]) / d[2]; if (s > 1 && s < t) { t = s; l = 5; } }
      for (const [ax, val, wall] of [[1, D, 0], [0, W, 1], [1, 0, 2], [0, 0, 3]]) {
        if (Math.abs(d[ax]) < 1e-6) continue;
        const s = (val - cam[ax]) / d[ax];
        if (s > 1 && s < t) {
          const hx = cam[0] + d[0] * s, hy = cam[1] + d[1] * s, hz = cam[2] + d[2] * s;
          if (hx >= -1 && hx <= W + 1 && hy >= -1 && hy <= D + 1 && hz >= -1 && hz <= H + 1) {
            t = s; l = 0;
            if (wall === 0 && hx > 155 && hx < 245 && hz < 205) l = 14; // 90x205 door on north wall
          }
        }
      }
      dep[y * dw + x] = t / 100; // true depth in metres
      lab[y * dw + x] = l;
    }
    return { id, R, p: [0, 0, assumedEye], fx, fy, lab, W: dw, H: dh, dep, dw, dh, w: 720, h: 960 };
  };
  const F = [0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => makeCamFrame(i + 1, deg));
  const rOld = tracked(F, { err: 0.09 }); // old locked metric=0.09
  const rNew = tracked(F, { err: 0.09, metric: false }); // new multi-cue scaling
  ok(rOld.ok && rNew.ok, 'tracked() solves synthetic 8-frame room');
  const maxSide = r => Math.max(...r.draft.sides.map(s => s.cm));
  const errOld = Math.abs(maxSide(rOld) - W) / W;
  const errNew = Math.abs(maxSide(rNew) - W) / W;
  ok(errOld > 0.22, `old metric-locked hold mode exhibits +30% scale inflation (err=${(errOld * 100).toFixed(1)}%)`);
  ok(errNew < 0.12, `new multi-cue hold mode (metric:false) recovers true scale accurately (err=${(errNew * 100).toFixed(1)}%, got ${Math.round(maxSide(rNew))} vs ${W} cm)`);
}

/* ==========================================================================
   4. PIXELS.JS EXIF FOCAL-LENGTH FALLBACK (NO 0xA405)
   ========================================================================== */
{
  function makeJpegExif({ f35 = 0, fl = null, fpx = null, fpy = null, fpu = 2, px = 0, py = 0, sofW = 4000, sofH = 3000 }) {
    const entries = [];
    const rationals = [];
    const addShort = (tag, val) => entries.push({ tag, type: 3, count: 1, val });
    const addLong = (tag, val) => entries.push({ tag, type: 4, count: 1, val });
    const addRat = (tag, num, den) => { const idx = rationals.length; rationals.push([num, den]); entries.push({ tag, type: 5, count: 1, ratIdx: idx }); };
    if (f35) addShort(0xA405, f35);
    if (fl) addRat(0x920A, fl[0], fl[1]);
    if (fpx) addRat(0xA20E, fpx[0], fpx[1]);
    if (fpy) addRat(0xA20F, fpy[0], fpy[1]);
    if (fpx || fpy) addShort(0xA210, fpu);
    if (px) addLong(0xA002, px);
    if (py) addLong(0xA003, py);

    // TIFF layout (little endian):
    // 0..7 header, 8..37 IFD0 (2 entries: Orientation + ExifIFDPointer)
    const ifd0Off = 8, subOff = 8 + 2 + 2 * 12 + 4; // 38
    const ratOff = subOff + 2 + entries.length * 12 + 4;
    const tiffLen = ratOff + rationals.length * 8;
    const app1Len = 2 + 6 + tiffLen; // length field + "Exif\0\0" + TIFF
    const total = 2 + 2 + app1Len + 11; // SOI + APP1 + SOF0
    const buf = new ArrayBuffer(total), v = new DataView(buf);
    let p = 0;
    v.setUint16(p, 0xFFD8); p += 2; // SOI
    v.setUint16(p, 0xFFE1); p += 2; // APP1
    v.setUint16(p, app1Len); p += 2;
    v.setUint32(p, 0x45786966); p += 4; v.setUint16(p, 0); p += 2; // "Exif\0\0"
    const t = p;
    v.setUint16(t, 0x4949); v.setUint16(t + 2, 42, true); v.setUint32(t + 4, ifd0Off, true);
    // IFD0: 2 entries
    v.setUint16(t + ifd0Off, 2, true);
    v.setUint16(t + ifd0Off + 2, 0x0112, true); v.setUint16(t + ifd0Off + 4, 3, true); v.setUint32(t + ifd0Off + 6, 1, true); v.setUint16(t + ifd0Off + 10, 1, true);
    v.setUint16(t + ifd0Off + 14, 0x8769, true); v.setUint16(t + ifd0Off + 16, 4, true); v.setUint32(t + ifd0Off + 18, 1, true); v.setUint32(t + ifd0Off + 22, subOff, true);
    // SubIFD
    v.setUint16(t + subOff, entries.length, true);
    entries.forEach((e, i) => {
      const o = t + subOff + 2 + i * 12;
      v.setUint16(o, e.tag, true); v.setUint16(o + 2, e.type, true); v.setUint32(o + 4, e.count, true);
      if (e.type === 3) v.setUint16(o + 8, e.val, true);
      else if (e.type === 4) v.setUint32(o + 8, e.val, true);
      else v.setUint32(o + 8, ratOff + e.ratIdx * 8, true);
    });
    rationals.forEach(([num, den], i) => {
      const o = t + ratOff + i * 8;
      v.setUint32(o, num, true); v.setUint32(o + 4, den, true);
    });
    p = t + tiffLen;
    // SOF0 marker
    v.setUint16(p, 0xFFC0); v.setUint16(p + 2, 9); v.setUint8(p + 4, 8);
    v.setUint16(p + 5, sofH); v.setUint16(p + 7, sofW);
    return buf;
  }

  const e1 = exif(makeJpegExif({ f35: 26 }));
  ok(e1.f35 === 26, `direct 0xA405 preserved (${e1.f35})`);

  // Android photo without 0xA405: 4.5 mm lens on 6.4x4.8 mm sensor (diag 8.0 mm) => f35 = 4.5 * 43.27 / 8.0 = 24.34 mm
  const e2 = exif(makeJpegExif({ fl: [45, 10], fpx: [6250, 1], fpy: [6250, 1], fpu: 3, px: 4000, py: 3000 }));
  ok(Math.abs(e2.f35 - 24.34) < 0.15, `EXIF fallback computes f35 from FocalLength + FocalPlaneResolution in cm (${e2.f35.toFixed(2)} mm)`);

  // Inch unit (fpu=2) and SOF fallback (px=py=0): 4.5 mm, 4032x3024 px at 16000 px/inch => sw=6.40 mm, sh=4.80 mm
  const e3 = exif(makeJpegExif({ fl: [45, 10], fpx: [16000, 1], fpy: [16000, 1], fpu: 2, sofW: 4032, sofH: 3024 }));
  ok(Math.abs(e3.f35 - 24.34) < 0.15, `EXIF fallback computes f35 from inches + SOF dimensions (${e3.f35.toFixed(2)} mm)`);
}

/* ==========================================================================
   5. AIM-GEO STEADY() OUTLIER TRIMMING & BESTFIT() MAGNETIC DISTORTION
   ========================================================================== */
{
  // 9 calm samples near [0, 1, 0] + 1 sudden 5° tap-jolt outlier
  const calm = Array.from({ length: 9 }, (_, i) => {
    const a = ((i % 3) - 1) * 0.15 * RAD;
    return [Math.sin(a), Math.cos(a), 0];
  });
  const withSpike = [...calm, [Math.sin(5 * RAD), Math.cos(5 * RAD), 0]];
  const st = AG.steady(withSpike);
  ok(st.shake < 0.4, `steady() trims isolated 5° tap-jolt outlier (shake=${st.shake.toFixed(2)}°)`);
  const errDeg = Math.abs(Math.atan2(st.d[0], st.d[1])) / RAD;
  ok(errDeg < 0.2, `steady() direction unaffected by outlier (bias=${errDeg.toFixed(2)}°)`);

  // Genuine continuous 3° shake must still exceed SHAKE = 1.4°
  const shaky = Array.from({ length: 12 }, (_, i) => {
    const ay = (i % 2 ? 1 : -1) * 2.8 * RAD, ae = (i % 3 - 1) * 2.2 * RAD;
    return [Math.sin(ay) * Math.cos(ae), Math.cos(ay) * Math.cos(ae), Math.sin(ae)];
  });
  const stShaky = AG.steady(shaky);
  ok(stShaky.shake > 2.0, `continuous 3° shake still rejected (shake=${stShaky.shake.toFixed(2)}°)`);

  // Magnetic distortion: 420x340 room, compass yawC bent by up to 22° near radiator/steel, while yawG is clean
  // Note: real wrong-axis gyro (yawH) accumulates cumulative angle and misses 360° closure (not wrapped to 0)
  const P = [[0, 0], [420, 0], [420, 340], [0, 340]], at = [210, 170], H = 149;
  const aimAt = (q, i, t, magErrDeg, cumYaw, again = 0) => {
    const dx = q[0] - at[0], dy = q[1] - at[1], d = Math.hypot(dx, dy) - 28;
    const trueYaw = AG.yawOf(dx, dy), el = Math.atan2((q[2] || 0) - H, d);
    return { k: 'c', i, yaw: trueYaw + magErrDeg * RAD, yawC: trueYaw + magErrDeg * RAD, yawG: cumYaw, yawH: cumYaw * 0.4, el, t, turn: cumYaw, run: 0, ...(again ? { again: 1 } : {}) };
  };
  const rawYaws = P.map(q => AG.yawOf(q[0] - at[0], q[1] - at[1]));
  const cum = [rawYaws[0]];
  for (let i = 1; i < 4; i++) cum.push(cum[i - 1] + AG.wrap(rawYaws[i] - rawYaws[i - 1]));
  cum.push(cum[3] + AG.wrap(rawYaws[0] - rawYaws[3])); // full 2π turn back to corner 0
  const aimsMag = [
    aimAt(P[0], 0, 1, 0, cum[0]),
    aimAt(P[1], 1, 3, 22, cum[1]),
    aimAt(P[2], 2, 5, -18, cum[2]),
    aimAt(P[3], 3, 7, 15, cum[3]),
    aimAt(P[0], 0, 9, 2, cum[4], 1)
  ];
  const fitMag = AG.bestFit(aimsMag, 4, { wall: { i: 0, cm: 420 } });
  ok(fitMag.ok && fitMag.by === 'yawG', `bestFit() rejects 22° magnetic distortion in favor of calibrated yawG (by=${fitMag.by})`);
  ok(Math.abs(fitMag.len[1] - 340) < 10, `magnetic-distorted room width accurate (${fitMag.len[1].toFixed(1)} vs 340 cm)`);

  // Reverse check: yaw (fused) & yawG corrupted, while pure compass yawC is clean -> bestFit() picks yawC!
  const aimsCompass = P.map((p, i) => {
    const a = aimAt(p, i, i * 2 + 1, 0, cum[i]);
    return { ...a, yaw: a.yawC + (i === 1 ? 18 * RAD : 0), yawG: cum[i] * 0.25, yawH: cum[i] * 0.15 };
  });
  const closeA = aimAt(P[0], 0, 10, 0, cum[4], 1);
  aimsCompass.push({ ...closeA, yaw: closeA.yawC + 10 * RAD, yawG: cum[4] * 0.25, yawH: cum[4] * 0.15 });
  const fitCompass = AG.bestFit(aimsCompass, 4, { wall: { i: 0, cm: 420 } });
  ok(fitCompass.ok && fitCompass.by === 'yawC', `bestFit() falls back to clean yawC when gyro channels are corrupted (by=${fitCompass.by})`);
  ok(Math.abs(fitCompass.len[1] - 340) < 10, `yawC fallback recovers room accurately (${fitCompass.len[1].toFixed(1)} vs 340 cm)`);
}

console.log(`PASS photo-aim-accuracy (${passed} assertions)`);

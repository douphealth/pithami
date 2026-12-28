// How good is the room out of tracked photos? One, two, four or eight taps, 32° apart, against the measured panoramas (pictures and nets' answers from cam-render.mjs).
//   node cam-numbers.mjs [way] [room] [LIST=1] [DRAW=1]
//   way: photo   only the first tap, through scan-photo.js as it is (phone's height and tilt given if it takes them)
//        plain   room(F, { metric: true }) of scan-room.js as js/scan.js calls it
//        join    js/cam-room.js (the taps alone)          joinq: the taps and the quiet pictures between them, and the look at the floor
// What the phone believes is spoilt as tracking is: height of the floor ±1.2 cm, length of a metre ±1 %, place ±0.6 cm, tilt ±0.2°, bearing ±0.3° (one sigma).
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { turn } from '../app/site/js/scan-geo.js'; import { room } from '../app/site/js/scan-room.js';
const HERE = new URL('.', import.meta.url).pathname.slice(1), O = HERE + '../out/cam/', RAD = Math.PI / 180, way = process.argv[2] || 'plain', only = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3] : '';
const med = (a, p = 0.5) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, p * a.length | 0)] : NaN; }, F32 = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd());
export const cast = (P, c, d) => { let s = Infinity; P.forEach((A, i) => { const B = P[(i + 1) % P.length], ex = B[0] - A[0], ey = B[1] - A[1], det = d[0] * ey - d[1] * ex; if (Math.abs(det) < 1e-9) return; const u = ((A[0] - c[0]) * ey - (A[1] - c[1]) * ex) / det, v = ((A[0] - c[0]) * d[1] - (A[1] - c[1]) * d[0]) / det; if (u > 1 && u < s && v >= 0 && v <= 1) s = u; }); return s; };
const inside = (p, L) => { let k = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if (L[i][1] > p[1] !== L[j][1] > p[1] && p[0] < (L[j][0] - L[i][0]) * (p[1] - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) k = !k; return k; };
export const rooms = ['hotel_room', 'lebombo', 'lythwood_lounge', 'lythwood_room', 'small_empty_house'].filter(n => fs.existsSync(O + n + '.json') && n.includes(only));
/** the pictures of one start with what the phone believes about them */
export function session(nm, s, seed = 1) {
  sd = seed * 7919 + s * 131 + nm.length * 17; const it = JSON.parse(fs.readFileSync(O + nm + '.json')).filter(t => t.s === s), floor = 1.2 * g(), long = 1 + 0.01 * g(), tilt = 0.2 * g(), lean = 0.2 * g();
  return it.map(t => ({ k: t.k, true: t, R: turn((t.yaw + 0.3 * g()) * RAD, (t.el + tilt + 0.05 * g()) * RAD, (t.roll + lean + 0.05 * g()) * RAD), fx: t.fx, fy: t.fy, p: [t.p[0] * long + 0.6 * g(), t.p[1] * long + 0.6 * g(), t.p[2] * long + floor + 0.5 * g()], turned: 0, lab: fs.readFileSync(O + t.id + '.lab'), W: t.S, H: t.S, dep: F32(O + t.id + '.dep'), dw: t.dw, dh: t.dh, w: t.w, h: t.h, id: t.k + 2 }));
}
/** the found walls (world of the phone, cm) against the true ones, only where the pictures looked */
export function judge(poly, H, T, seen, long = 1) {
  const E = [], bear = new Set(); for (const f of seen) { const t = f.true, half = Math.atan(0.5 / t.fx) * 0.92; for (let a = -half; a <= half; a += 0.02) { const y = t.yaw * RAD + a, d = [Math.sin(y), Math.cos(y)], r = cast(poly, t.p, d), q = cast(T.poly, t.p, d); if (Number.isFinite(q)) E.push(Number.isFinite(r) ? r / q : 0.3); bear.add(Math.round(y / RAD / 4) * 4 % 360); } } void long;
  const m = med(E); let u = 0, v = 0; for (let x = -1000; x < 1000; x += 20) for (let y = -760; y < 900; y += 20) { const i = inside([x, y], poly), j = inside([x, y], T.poly); if (i || j) u++; if (i && j) v++; }
  return { size: (m - 1) * 100, off: med(E.map(e => Math.abs(e - 1))) * 100, off9: med(E.map(e => Math.abs(e - 1)), 0.9) * 100, shape: med(E.map(e => Math.abs(e / m - 1))) * 100, h: H ? (H / T.H - 1) * 100 : NaN, iou: v / u };
}
/** whoever takes one photo of a room turns to where there is most to see: the picture with the longest way to the wall */
const START = {}, first = (L, T) => L.filter(f => f.k >= 0 && f.k % 2 === 0).map(f => { const y = f.true.yaw * RAD; return [f.k, med([-0.25, -0.12, 0, 0.12, 0.25].map(a => cast(T.poly, f.true.p, [Math.sin(y + a), Math.cos(y + a)])))]; }).reduce((a, b) => b[1] > a[1] ? b : a)[0];
if (process.argv[1] && process.argv[1].endsWith('cam-numbers.mjs')) {
  let join = null; try { join = (await import('../app/site/js/cam-room.js')).tracked; } catch (e) { if (/^join/.test(way)) throw e; }
  const SW = way === 'photo' ? await import('../app/site/js/snap-worker.js') : null, { photo } = way === 'photo' ? await import('../app/site/js/scan-photo.js') : {}, sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp');
  const pics = [], ALL = {}; for (const nm of rooms) {
    const T = JSON.parse(fs.readFileSync(HERE + '../app/test/pano/' + nm + '.json')); for (let s = 0; s < 3; s++) {
      const L = session(nm, s), line = []; for (const n of way === 'photo' ? [1] : [1, 2, 4, 8]) {
        const k0 = Math.min(START[nm + s] ??= first(L, T), 16 - 2 * n), taps = L.filter(f => f.k >= k0 && f.k % 2 === 0 && f.k < k0 + 2 * n), F = way === 'joinq' ? L.filter(f => f.k < 0 || f.k >= k0 && f.k <= k0 + (n - 1) * 2) : taps, t0 = performance.now(); let r = null, poly = null, H = 0;
        try {
          if (way === 'photo') {
            const f = taps[0], t = f.true, k = 1000 / t.h, raw = await sharp(O + t.id + '.jpg').resize(Math.round(t.w * k), 1000).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), lens = t.fy, Q = SW.look(new Uint8ClampedArray(raw.data), raw.info.width, raw.info.height, lens), R = f.R;
            const plain = process.env.PLAIN; r = photo({ lab: f.lab, W: f.W, H: f.H, dep: f.dep, dw: f.dw, dh: f.dh, w: t.w, h: t.h, f: lens, f0: lens, D: Q.D, X: Q.X.slice(0, 2).map(x => x.q), ...(plain ? {} : { up: [R[6], R[7], R[8]], uperr: 0.4, eye: { cm: f.p[2], err: 2 }, ferr: 0.01 }) });
            if (r.ok) { const C = r.plan.cams[0], m = r.size.k, n = Math.hypot(C.R[2], C.R[5]), fw = [C.R[2] / n, C.R[5] / n], y = Math.atan2(R[2], R[5]); H = r.draft.h; // the plan turned back so that the phone looks where it looked
              poly = r.draft.poly.map(p => { const a = p[0] - C.p[0] * m, b = p[1] - C.p[1] * m, ahead = a * fw[0] + b * fw[1], right = b * fw[0] - a * fw[1]; return [t.p[0] + Math.sin(y) * ahead + Math.cos(y) * right, t.p[1] + Math.cos(y) * ahead - Math.sin(y) * right]; }); }
          } else { r = way === 'plain' ? room(F.map(f => ({ ...f })), { metric: true }) : join(F.map(f => ({ ...f })), { err: 0.015 }); if (r.ok) { poly = r.out.poly; H = r.draft.h; } }
        } catch (e) { r = { ok: false, why: String(e && e.stack || e).slice(0, 200) }; }
        const ms = performance.now() - t0, key = n; ALL[key] ??= []; if (!r || !r.ok) { line.push(`${n}: no (${r && r.why})`); ALL[key].push(null); continue; } const j = judge(poly, H, T, taps); ALL[key].push(j); line.push(`${n}: size ${j.size.toFixed(1)}% off ${j.off.toFixed(1)}/${j.off9.toFixed(0)} h ${j.h.toFixed(1)}% iou ${j.iou.toFixed(2)} ${ms | 0}ms`);
        if (process.env.DRAW) { const pt = Q => Q.map(p => (200 + p[0] * 0.19).toFixed(1) + ',' + (190 - p[1] * 0.19).toFixed(1)).join(' '), rays = taps.map(f => { const y = f.true.yaw * RAD, h = Math.atan(0.5 / f.fx); return `<path d="M${pt([f.true.p])}L${pt([[f.true.p[0] + Math.sin(y - h) * 300, f.true.p[1] + Math.cos(y - h) * 300]])}L${pt([[f.true.p[0] + Math.sin(y + h) * 300, f.true.p[1] + Math.cos(y + h) * 300]])}Z" fill="#fc0" fill-opacity=".25"/>`; }).join(''); pics.push(`<svg x="${(pics.length % 4) * 405}" y="${Math.floor(pics.length / 4) * 400}" width="400" height="395"><rect width="400" height="395" fill="#fff"/><polygon points="${pt(T.poly)}" fill="#ddd" stroke="#888" stroke-width="3"/>${rays}<polygon points="${pt(poly)}" fill="none" stroke="#c30" stroke-width="3"/><text x="8" y="18" font-size="15">${nm} s${s} n${n}: ${j.off.toFixed(1)}% iou ${j.iou.toFixed(2)}</text></svg>`); }
      } if (process.env.LIST) console.log(nm, 's' + s, line.join(' | ')); } }
  console.log(way); for (const n in ALL) { const A = ALL[n].filter(Boolean), f = (k, p) => med(A.map(a => Math.abs(a[k])), p).toFixed(1); console.log(`  ${n} photo(s): done ${A.length} of ${ALL[n].length} | size off ${f('size')} % (90%: ${f('size', 0.9)}) | a wall is off ${f('off')} % (90% of the rooms: ${f('off', 0.9)}), the worst tenth of the walls ${f('off9')} % | height ${f('h')} % (90%: ${f('h', 0.9)}) | area shared ${med(A.map(a => a.iou)).toFixed(2)} (worst tenth ${med(A.map(a => a.iou), 0.1).toFixed(2)})`); }
  if (pics.length) await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1620" height="${Math.ceil(pics.length / 4) * 400}">${pics.join('')}</svg>`)).jpeg({ quality: 80 }).toFile(HERE + `cam-${way}${only ? '-' + only : ''}.jpg`);
}

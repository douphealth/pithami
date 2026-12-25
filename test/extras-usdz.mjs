/* Reads the iPhone file with a reader that shares nothing with the writer: node extras-usdz.mjs [file.usdz w d h]
   Without a file it makes one for every kind of furniture and checks them all. */
import { readFileSync } from 'node:fs';
import { shells, SIZE } from './extras-shapes.mjs';
import { usdz } from '../site/js/three/usdz.js';
import { KNOWN } from '../site/js/three/shapes.js';
import { upOf } from '../site/js/catalog.js';
import { deflateSync, crc32 } from 'node:zlib';
export function read(b) { // → { files: Map name → bytes }, throws when a rule of the format is broken
  const v = new DataView(b.buffer, b.byteOffset, b.length), e = b.length - 22; if (v.getUint32(e, true) !== 0x06054b50) throw Error('no end record'); const n = v.getUint16(e + 10, true); let o = v.getUint32(e + 16, true), end = 0; const files = new Map(); if (o + v.getUint32(e + 12, true) !== e) throw Error('directory size');
  for (let i = 0; i < n; i++) {
    if (v.getUint32(o, true) !== 0x02014b50) throw Error('directory entry'); const flags = v.getUint16(o + 8, true), method = v.getUint16(o + 10, true), crc = v.getUint32(o + 16, true), size = v.getUint32(o + 20, true), raw = v.getUint32(o + 24, true), nl = v.getUint16(o + 28, true), at = v.getUint32(o + 42, true), name = new TextDecoder().decode(b.subarray(o + 46, o + 46 + nl)); o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    if (method || flags || size !== raw) throw Error(name + ' is packed'); if (v.getUint32(at, true) !== 0x04034b50) throw Error(name + ' local header'); if (at !== end) throw Error(name + ' has a hole before it'); const lnl = v.getUint16(at + 26, true), ex = v.getUint16(at + 28, true), data = at + 30 + lnl + ex; if (data % 64) throw Error(name + ' starts at ' + data + ', not a multiple of 64'); if (ex && v.getUint16(at + 30 + lnl + 2, true) !== ex - 4) throw Error(name + ' padding field');
    if (new TextDecoder().decode(b.subarray(at + 30, at + 30 + lnl)) !== name || v.getUint32(at + 18, true) !== size) throw Error(name + ' header mismatch'); const d = b.subarray(data, data + size); if ((crc32(d) >>> 0) !== crc || v.getUint32(at + 14, true) !== crc) throw Error(name + ' checksum'); files.set(name, d); end = data + size;
  } return files;
}
export function parse(files) {
  const first = [...files.keys()][0], t = new TextDecoder().decode(files.get(first)); if (!first.endsWith('.usda') || !t.startsWith('#usda 1.0\n')) throw Error('first file must be the scene'); let k = 0; for (const c of t) { if (c === '{') k++; if (c === '}') k--; if (k < 0) throw Error('braces'); } if (k) throw Error('braces'); if (/NaN|undefined|Infinity|e-\d/.test(t)) throw Error('bad number');
  const unit = +t.match(/metersPerUnit = ([\d.]+)/)[1], up = t.match(/upAxis = "(\w)"/)[1], root = t.match(/defaultPrim = "(\w+)"/)[1]; if (!t.includes(`def Xform "${root}"`)) throw Error('default prim');
  const nums = s => (s.match(/-?[\d.]+/g) || []).map(Number), M = []; for (const m of t.matchAll(/def Mesh "(\w+)"[\s\S]*?\n}\n/g)) { const g = r => { const q = m[0].match(r); return q ? nums(q[1]) : null; }, x = { name: m[1], cnt: g(/faceVertexCounts = \[([^\]]*)\]/), i: g(/faceVertexIndices = \[([^\]]*)\]/), p: g(/points = \[([^\]]*)\]/), n: g(/normals = \[([^\]]*)\]/), st: g(/primvars:st = \[([^\]]*)\]/), mat: m[0].match(/material:binding = <([^>]+)>/)[1] }; const sum = x.cnt.reduce((a, b) => a + b, 0); if (sum !== x.i.length || Math.max(...new Set(x.i)) * 3 + 3 !== x.p.length || (x.n && x.n.length !== x.p.length) || (x.st && x.st.length !== 2 * sum)) throw Error(x.name + ' lists do not fit'); if (!t.includes(`def Material "${x.mat.split('/').pop()}"`)) throw Error(x.name + ' material missing'); M.push(x); }
  const pics = [...t.matchAll(/@\.\/([^@]+)@/g)].map(m => m[1]); for (const p of pics) { const f = files.get(p); if (!f || f[1] !== 0x50 || f[2] !== 0x4e) throw Error('picture ' + p); } return { unit, up, M, pics, text: t };
}
const tri = x => { const o = []; let k = 0; for (const c of x.cnt) { for (let j = 2; j < c; j++) o.push(x.i[k], x.i[k + j - 1], x.i[k + j]); k += c; } return o; };
export function check(b, it) { // → worst size error in cm
  const f = read(b), q = parse(f), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; if (q.up !== 'Y') throw Error('up'); let open = 0, vol = 0, tapes = 0; for (const x of q.M) { const s = shells({ p: x.p, i: tri(x), n: x.n || [] }); open += s.open || 0; if (s.inward) throw Error(x.name + ' has ' + s.inward + ' shells inside out'); if (x.name.startsWith('Tape')) { tapes++; continue; } for (let i = 0; i < x.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], x.p[i]); hi[i % 3] = Math.max(hi[i % 3], x.p[i]); } }
  const k = q.unit * 100, S = hi.map((h, i) => (h - lo[i]) * k), err = Math.max(Math.abs(S[0] - it.w), Math.abs(S[1] - it.h), Math.abs(S[2] - it.d), Math.abs(lo[1] * k - upOf(it))); return { err, open, parts: q.M.length - tapes, tapes, kb: b.length / 1024, tris: q.M.reduce((s, x) => s + tri(x).length / 3, 0) };
}
if (process.argv[1].endsWith('extras-usdz.mjs')) {
  const [, , file, w, d, h] = process.argv; if (file) { console.log(check(new Uint8Array(readFileSync(file)), { w: +w, d: +d, h: +h })); process.exit(); }
  const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length); o.write(t, 4); d.copy(o, 8); o.writeUInt32BE(crc32(o.subarray(4, 8 + d.length)) >>> 0, 8 + d.length); return o; }, png = new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])), chunk('IDAT', deflateSync(Buffer.from([0, 255, 206, 31]))), chunk('IEND', Buffer.alloc(0))]));
  let worst = 0, big = 0, open = 0, most = 0, bad = 0; for (const kind of KNOWN) for (const g of [0.75, 1, 1.3]) { const s = SIZE[kind].map((v, i) => (kind === 'rug' && i === 2 ? 1 : Math.round(v * g * 10) / 10)); const it = { id: 'x', kind, w: s[0], d: s[1], h: s[2], r: 0, x: 0, y: 0 }; try { const r = check(usdz(it, {}, () => png), it); worst = Math.max(worst, r.err); big = Math.max(big, r.kb); most = Math.max(most, r.tris); open += r.open; } catch (e) { bad++; console.log('FAIL', kind, s.join('×'), e.message); } }
  console.log(`${KNOWN.length * 3} files: worst size error ${worst.toFixed(4)} cm | open edges ${open} | largest ${big.toFixed(0)} KB, ${most} triangles`); console.log(bad || open || worst > 0.01 ? 'FAILED' : 'PASS'); process.exitCode = bad || open || worst > 0.01 ? 1 : 0;
}

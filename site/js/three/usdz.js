/* A 3D file for iPhone (USDZ), made on the phone in one go, without waiting: Safari only opens it straight out of the tap.
   It is a zip without compression; the data of every file starts at a multiple of 64 bytes. Centimetres, up is Y, the front looks at you. */
import { furniture } from './shapes.js';
import { S } from './mesh.js';
import { table, lin, MAT } from './style.js';

const n3 = v => { const t = v.toFixed(3).replace(/\.?0+$/, ''); return t === '-0' ? '0' : t; }, tup = (a, k, n) => { let s = ''; for (let i = 0; i < a.length; i += k) { s += (i ? ',(' : '(') + n(a[i]); for (let j = 1; j < k; j++) s += ',' + n(a[i + j]); s += ')'; } return s; };
const surface = { [MAT.metal]: [0.3, 0.9], [MAT.satin]: [0.35, 0], [MAT.screen]: [0.12, 0], [MAT.wood]: [0.55, 0], [MAT.woodUp]: [0.55, 0], [MAT.leaf]: [0.6, 0] };

/* a flat closed strip: corner o, along u, across v (both in cm), thickness t. The picture lies on the side u × v looks to. */
const slab = (o, u, v, t) => { const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c), k = c.map(q => q / l * t), P = []; for (const z of [0, 1]) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) P.push(o.map((q, i) => q + u[i] * a + v[i] * b + k[i] * z)); return P; };
const SIDES = [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];

/* the three tapes: width on the floor in front, depth on the floor at the right, height standing at the left */
export function tapes(it, wide = 9, gap = 4) {
  const { w, d, h } = it, L = [{ cm: w, P: slab([-w / 2, 0, d / 2 + gap + wide], [w, 0, 0], [0, 0, -wide], 0.3) }, { cm: d, P: slab([w / 2 + gap + wide, 0, d / 2], [0, 0, -d], [-wide, 0, 0], 0.3) }]; if (h >= 12) L.push({ cm: h, up: true, P: slab([-w / 2 - gap, 0, d / 2 - 0.4], [0, h, 0], [-wide, 0, 0], 0.3) }); return L.map(t => ({ ...t, wide }));
}

/* it: { kind, w, d, h, … }; image(cm, wide) → bytes of a PNG with the tape. Returns the bytes of the file. */
export function usdz(it, room, image) {
  const m = furniture(it, true), T = table(room), name = Object.keys(S), out = [], mats = [], files = [], M = '/Root/Materials/';
  for (let s = 0; s < name.length; s++) {
    const at = new Map(), p = [], n = [], i = []; for (let k = 0; k < m.i.length; k += 3) { if (m.s[m.i[k]] !== s) continue; for (let j = 0; j < 3; j++) { const v = m.i[k + j]; let q = at.get(v); if (q === undefined) { at.set(v, q = p.length / 3); for (let e = 0; e < 3; e++) { p.push(m.p[3 * v + e]); n.push(m.n[3 * v + e]); } } i.push(q); } } if (!i.length) continue;
    const [hex, mat] = T[name[s]], [rough, metal] = surface[mat] || [0.9, 0], c = lin(hex).map(n3).join(', '); out.push(mesh('Part_' + name[s], p, n, i, 3, M + 'Mat_' + name[s]));
    mats.push(`def Material "Mat_${name[s]}"\n{\ntoken outputs:surface.connect = <${M}Mat_${name[s]}/Surface.outputs:surface>\ndef Shader "Surface"\n{\nuniform token info:id = "UsdPreviewSurface"\ncolor3f inputs:diffuseColor = (${c})\n${mat === MAT.shade ? `color3f inputs:emissiveColor = (0.3, 0.24, 0.14)\n` : ''}float inputs:roughness = ${rough}\nfloat inputs:metallic = ${metal}\nfloat inputs:opacity = ${mat === MAT.glass ? 0.25 : 1}\nint inputs:useSpecularWorkflow = 0\ntoken outputs:surface\n}\n}\n`);
  }
  tapes(it).forEach((t, k) => {
    const p = t.P.flat(), i = SIDES.flat(), st = SIDES.flatMap((f, j) => (j ? [0.3, 0.02, 0.3, 0.02, 0.3, 0.02, 0.3, 0.02] : [0, 0, 1, 0, 1, 1, 0, 1])); files.push([`tape${k}.png`, image(t.cm, t.wide)]); out.push(mesh('Tape_' + k, p, null, i, 4, M + 'Tape_' + k, st));
    mats.push(`def Material "Tape_${k}"\n{\ntoken outputs:surface.connect = <${M}Tape_${k}/Surface.outputs:surface>\ndef Shader "Surface"\n{\nuniform token info:id = "UsdPreviewSurface"\ncolor3f inputs:diffuseColor.connect = <${M}Tape_${k}/Image.outputs:rgb>\nfloat inputs:roughness = 0.8\nfloat inputs:metallic = 0\nint inputs:useSpecularWorkflow = 0\ntoken outputs:surface\n}\ndef Shader "Uv"\n{\nuniform token info:id = "UsdPrimvarReader_float2"\nstring inputs:varname = "st"\nfloat2 outputs:result\n}\ndef Shader "Image"\n{\nuniform token info:id = "UsdUVTexture"\nasset inputs:file = @./tape${k}.png@\nfloat2 inputs:st.connect = <${M}Tape_${k}/Uv.outputs:result>\ntoken inputs:sourceColorSpace = "sRGB"\ntoken inputs:wrapS = "clamp"\ntoken inputs:wrapT = "clamp"\nfloat3 outputs:rgb\n}\n}\n`);
  });
  const text = `#usda 1.0\n(\n    defaultPrim = "Root"\n    metersPerUnit = 0.01\n    upAxis = "Y"\n)\n\ndef Xform "Root" (\n    prepend apiSchemas = ["Preliminary_AnchoringAPI"]\n    kind = "component"\n)\n{\nuniform token preliminary:anchoring:type = "plane"\nuniform token preliminary:planeAnchoring:alignment = "horizontal"\n${out.join('')}def Scope "Materials"\n{\n${mats.join('')}}\n}\n`;
  return zip([['model.usda', new TextEncoder().encode(text)], ...files]);
}
function mesh(name, p, n, i, k, mat, st) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let q = 0; q < p.length; q++) { lo[q % 3] = Math.min(lo[q % 3], p[q]); hi[q % 3] = Math.max(hi[q % 3], p[q]); }
  return `def Mesh "${name}" (\nprepend apiSchemas = ["MaterialBindingAPI"]\n)\n{\nuniform bool doubleSided = 0\nfloat3[] extent = [${tup([...lo, ...hi], 3, n3)}]\nint[] faceVertexCounts = [${new Array(i.length / k).fill(k).join(',')}]\nint[] faceVertexIndices = [${i.join(',')}]\npoint3f[] points = [${tup(p, 3, n3)}]\n${n ? `normal3f[] normals = [${tup(n, 3, n3)}] (\ninterpolation = "vertex"\n)\n` : ''}${st ? `texCoord2f[] primvars:st = [${tup(st, 2, n3)}] (\ninterpolation = "faceVarying"\n)\n` : ''}rel material:binding = <${mat}>\nuniform token subdivisionScheme = "none"\n}\n`;
}

let crcT; const crc = b => { if (!crcT) { crcT = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[i] = c; } } let c = -1; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
export function zip(files) { // [[name, bytes]…]
  const L = files.map(([n, b]) => ({ n: new TextEncoder().encode(n), b, c: crc(b) })); let off = 0; for (const f of L) { f.off = off; let pad = (64 - (off + 30 + f.n.length) % 64) % 64; if (pad && pad < 4) pad += 64; f.pad = pad; off += 30 + f.n.length + pad + f.b.length; } const dir = off; off += L.reduce((s, f) => s + 46 + f.n.length, 0); const u = new Uint8Array(off + 22), v = new DataView(u.buffer);
  const common = (o, f) => { v.setUint16(o, 10, true); v.setUint16(o + 2, 0, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 0x5821, true); v.setUint32(o + 10, f.c, true); v.setUint32(o + 14, f.b.length, true); v.setUint32(o + 18, f.b.length, true); v.setUint16(o + 22, f.n.length, true); }; let o = dir;
  for (const f of L) { v.setUint32(f.off, 0x04034b50, true); common(f.off + 4, f); v.setUint16(f.off + 28, f.pad, true); u.set(f.n, f.off + 30); if (f.pad) { const e = f.off + 30 + f.n.length; v.setUint16(e, 0x1986, true); v.setUint16(e + 2, f.pad - 4, true); } u.set(f.b, f.off + 30 + f.n.length + f.pad); v.setUint32(o, 0x02014b50, true); v.setUint16(o + 4, 10, true); common(o + 6, f); v.setUint32(o + 42, f.off, true); u.set(f.n, o + 46); o += 46 + f.n.length; }
  v.setUint32(o, 0x06054b50, true); v.setUint16(o + 8, L.length, true); v.setUint16(o + 10, L.length, true); v.setUint32(o + 12, o - dir, true); v.setUint32(o + 16, dir, true); return u;
}

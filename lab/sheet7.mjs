// puts several screenshots next to each other: node sheet7.mjs <out.jpg> <height> <png> <png> …
import { createRequire } from 'node:module'; const sharp = createRequire('C:/Users/Papal/claude-tools/wr/node_modules/')('sharp');
const [out, H, ...L] = process.argv.slice(2), h = +H; const P = await Promise.all(L.map(async f => { const b = await sharp(f).resize({ height: h }).png().toBuffer(), m = await sharp(b).metadata(); return { b, w: m.width }; })); let x = 0; const C = P.map(p => { const c = { input: p.b, left: x, top: 0 }; x += p.w + 12; return c; });
await sharp({ create: { width: x - 12, height: h, channels: 3, background: '#ffffff' } }).composite(C).jpeg({ quality: 82 }).toFile(out); console.log(out, x, h);

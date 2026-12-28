// node sheet.mjs out.jpg height file … : screenshots side by side, to look at them together
import { createRequire } from 'node:module'; const sharp = createRequire('C:/Users/Papal/claude-tools/wr/')('sharp'), S = new URL('../shots/', import.meta.url).pathname.slice(1), [out, h, ...L] = process.argv.slice(2), H = +h; let x = 0; const P = [];
for (const f of L) { const b = await sharp(S + f + '.png').resize({ height: H }).toBuffer({ resolveWithObject: true }); P.push({ input: b.data, left: x, top: 0 }); x += b.info.width + 10; }
await sharp({ create: { width: x, height: H, channels: 3, background: '#888' } }).composite(P).jpeg({ quality: 82 }).toFile(new URL('.', import.meta.url).pathname.slice(1) + out); console.log(out, x, H);

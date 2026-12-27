// The picture to send: the photo with every size drawn in, below it the plan and the list. Always light, 1,080 dots wide, as calm as a surveyor's sheet.
//   sheet({ pic, M, room, lines, word, num, long, unsure, title, sums, trust, brand, legend, rough, ask }) → a JPEG
import { bounds } from './geom.js';
import { scene, wallTapes, tape, NUM, T } from './draw.js';
import { paint, lies } from './photo-marks.js';

const W = 1080, SIDE = 40, INK = '#14302D', QUIET = '#3D5C57', PAPER = '#F6F4EC';
function fit(c, s, max, size, weight = 700) { let f = size; do { c.font = `${weight} ${f}px ${NUM}`; if (c.measureText(s).width <= max) break; f -= 1; } while (f > 15); return f; }
/** long text on several lines → how many */
function wrap(c, s, x, y, max, step) { let line = '', n = 0; for (const w of s.split(' ')) { const q = line ? line + ' ' + w : w; if (c.measureText(q).width > max && line) { c.fillText(line, x, y + n++ * step); line = w; } else line = q; } if (line) c.fillText(line, x, y + n++ * step); return n; }

export async function sheet(o) {
  const { pic, M, room } = o, pw = W - 2 * SIDE, k = Math.min(pw / pic.width, 1340 / pic.height), w = Math.round(pic.width * k), h = Math.round(pic.height * k), list = [...room.items.filter(i => !lies(i)), ...room.items.filter(lies), ...room.openings], rows = Math.max(5, Math.ceil(list.length / (list.length > 12 ? 2 : 1))), top = 132, low = Math.max(330, Math.min(rows, 12) * 40 + 56), H = top + h + 44 + low + 84;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H; c.fillStyle = PAPER; c.fillRect(0, 0, W, H); c.fillStyle = INK; c.textBaseline = 'alphabetic';
  // what it is and how large
  fit(c, o.title, pw, 50); c.fillText(o.title, SIDE, 66); c.fillStyle = QUIET; fit(c, o.sums, pw, 31, 600); c.fillText(o.sums, SIDE, 108);
  // the photo, sharp, and the same marks as on the page
  const x = SIDE + (pw - w) / 2, V = { s: k, W: w, H: h, px: p => [p[0] * k + x, p[1] * k + top] }; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, top, w, h); paint(c, M, V, { u: Math.max(1.55, w / 560), sel: null, word: o.word, num: o.num, long: o.long, room, lines: o.lines, unsure: o.unsure, max: 13, dots: false });
  // the plan
  const y = top + h + 44, b = bounds(room.poly), box = [SIDE + 56, y + 8, SIDE + 470, y + low - 48], s = Math.min((box[2] - box[0]) / (b[2] - b[0] + 2 * T), (box[3] - box[1]) / (b[3] - b[1] + 2 * T)), x0 = (box[0] + box[2]) / 2 - (b[0] + b[2]) / 2 * s, y0 = box[1] + T * s - b[1] * s + 40; c.save(); scene(c, { ...room, floor: room.floor || 'oak', style: room.style || 'shutter' }, { s, x: x0, y: y0 }, { dpr: 2 }); c.restore();
  for (const q of wallTapes(room.poly, p => [p[0] * s + x0, p[1] * s + y0], T * s + 18, 24)) tape(c, q.a, q.b, (o.unsure && o.unsure(q.i) ? '~' : '') + o.short(q.len), { thick: 25, size: 20, px: s, dpr: 1.5, stop: true });
  // every thing with its size, so that nothing depends on what had room on the photo
  const lx = SIDE + 530, lw = W - SIDE - lx, two = list.length > 12, cw = two ? lw / 2 - 10 : lw; if (list.length) { c.fillStyle = QUIET; fit(c, o.legend, lw, 21, 500); c.fillText(o.legend, lx, y + 26); } list.slice(0, two ? 24 : 12).forEach((i, n) => { const X = lx + (two && n >= 12 ? lw / 2 + 10 : 0), Y = y + 68 + (n % 12) * 40, d = i.sill === undefined ? lies(i) ? [i.w, i.d] : i.kind === 'curtain' ? [i.w, i.h] : [i.w, i.d, i.h] : [i.w, i.h], t = (i.sill === undefined && o.rough && o.rough(i) ? '~' : '') + d.map(o.num).join(' × '); c.fillStyle = INK; const f = two ? 20 : 26; c.font = `700 ${f}px ${NUM}`; const tw = c.measureText(t).width; c.fillText(t, X + cw - tw, Y); c.font = `600 ${f}px ${NUM}`; c.fillText(o.word(i.kind) + (i.sill === undefined && o.ask ? o.ask(i) : ''), X, Y, cw - tw - 14); c.fillStyle = 'rgba(20,48,45,.16)'; c.fillRect(X, Y + 11, cw, 1.5); });
  // how far one may trust it, always
  c.fillStyle = QUIET; c.font = `500 23px ${NUM}`; const plain = !o.brand, n = wrap(c, o.trust, SIDE, H - 46, plain ? pw : pw - 210, 27); void n; if (o.brand) { const X = W - SIDE - 178, Y = H - 70; c.fillStyle = '#FFCE1F'; c.fillRect(X, Y, 50, 27); c.fillStyle = '#8A9391'; c.fillRect(X - 3, Y - 3, 5, 34); c.strokeStyle = '#1B1A12'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(X + 10 + i * 8.5, Y); c.lineTo(X + 10 + i * 8.5, Y + (i % 2 ? 15 : 9)); } c.stroke(); c.fillStyle = INK; c.font = `700 30px ${NUM}`; c.fillText(o.brand, X + 62, Y + 24); }
  return new Promise((yes, no) => cv.toBlob(q => q ? yes(q) : no(new Error('picture')), 'image/jpeg', 0.92));
}

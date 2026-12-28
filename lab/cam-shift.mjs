// Does the net that names things put its edges a little off? The same picture as it is and upside down: an edge that is right lands on itself when turned back.
// Half of the difference is the net's own shift. No truth is used here.   node cam-shift.mjs   → dots of 512, plus = too low
import { serve, open } from './chrome.mjs';
const S = await serve(), B = await open(), med = (a, p = 0.5) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, p * a.length | 0)] : NaN; };
const ids = []; for (const n of ['small_empty_house', 'lebombo', 'lythwood_room', 'hotel_room', 'lythwood_lounge']) for (const s of [0, 1, 2]) for (const k of ['03', '08', '12']) ids.push(`${n}_${s}_${k}`);
try {
  const p = await B.newPage(); await p.goto(S.at + '/lab/cam.html'); const all = { floor: [], ceil: [] };
  for (const id of ids) {
    const r = await p.evaluate(async id => {
      const { brain } = await import('/app/js/brain.js'), i = new Image(); i.src = '/out/cam/' + id + '.jpg'; await i.decode(); const W = 812, H = 1083, N = 512;
      const draw = fy => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (fy) { g.translate(0, H); g.scale(1, -1); } g.drawImage(i, (W - i.naturalWidth) / 2, 0); return c; };
      const a = (await brain.look(draw(0), { f: 1 })).lab, q = (await brain.look(draw(1), { f: 1 })).lab, c = new Uint8Array(N * N), FL = [3, 28, 6, 11, 13, 29, 52], out = { floor: [], ceil: [] }; for (let y = 0; y < N; y++) c.set(q.subarray((N - 1 - y) * N, (N - y) * N), y * N);
      const edge = (L, x, on, up) => { let y = up ? 0 : N - 1, d = up ? 1 : -1, n = 0; while (y >= 0 && y < N && on(L[y * N + x])) { y += d; n++; } return n > 20 && n < N - 20 ? y + (up ? 0 : 1) : null; };
      for (let x = Math.round(N * 0.22); x < N * 0.78; x += 3) for (const [k, on, up] of [['floor', v => v === 5 || FL.includes(v), false], ['ceil', v => v === 5 || FL.includes(v), true]] /* upside down the floor is called ceiling */) { const u = edge(a, x, on, up), v = edge(c, x, on, up); if (u !== null && v !== null && Math.abs(u - v) < 24) out[k].push((u - v) / 2); }
      return out; }, id);
    for (const k in all) if (r[k].length > 25) all[k].push(med(r[k]));
  }
  for (const k in all) console.log(k, 'pictures', all[k].length, 'middle', med(all[k]).toFixed(2), 'quarter', med(all[k], 0.25).toFixed(2), 'three quarters', med(all[k], 0.75).toFixed(2));
} finally { await B.close(); S.s.close(); }
process.exit(0);

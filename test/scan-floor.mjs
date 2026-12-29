/* Turning round with a phone that knows the real room: is the floor known? node scan-floor.mjs   (needs test/pano; about half a minute)
     surface: the phone finds the floor by itself      depth: it finds no surface, but it knows how deep the picture is      nothing: neither, then a usual height is taken and the scan still runs */
import { start, page, wait, ok, done } from './scan-kit.mjs';
const K = await start(), step = (p, ms, s) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('stuck at: ' + s)), ms))]);
await Promise.all([['surface', {}, 'plane'], ['depth', { blank: true, depth: true }, 'depth'], ['nothing', { blank: true }, '']].map(async ([name, X, how]) => {
  let q = null; try {
    q = await step(page(K, { xr: true, X, F: { quickest: 62, from: { width: 360, height: 480 } } }), 20000, 'opening the page'); await step(q.until(() => document.querySelector('#app').dataset.screen === 'scan' && document.querySelector('#scr .main'), 15000), 16000, 'the first page'); await q.tap('Start'); await step(q.until(() => document.querySelector('.sc') && document.querySelector('.sc').dataset.step === 'on', 15000), 16000, 'the camera'); await q.js(() => F.follow(true));
    let r = null; for (let i = 0; i < 16; i++) { await wait(700); r = await step(q.js(async () => { const L = (await import('/js/screens/scan.js')).looking(), e = L.live && (L.live.eye || L.live); return e && { way: e.way, how: e.floor ? e.floor.how : '-', y: e.Y, floor: X.floor, n: parseInt((document.querySelector('.sc-n') || {}).textContent) || 0 }; }), 9000, 'asking the page'); if (r && r.n > 1 && (!how || r.y !== null)) break; }
    ok(r && r.way === 'ar' && r.how === how, `${name}: floor by "${r && r.how}"`); ok(how ? r.y !== null && Math.abs(r.y - r.floor) < 0.03 : r.y === null, how ? `${name}: ${((r.y - r.floor) * 100).toFixed(1)} cm off` : `${name}: no floor, a usual height is taken`); ok(r.n > 1, `${name}: pictures are taken (${r.n})`); ok(!q.errors.length, `${name}: no errors ${q.errors.slice(0, 2).join(' ; ')}`);
  } catch (e) { ok(false, name + ': ' + e.message.slice(0, 400)); }
})); K.end(); done(); setTimeout(() => process.exit(), 300);

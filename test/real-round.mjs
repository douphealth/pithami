/* Looks all round from the middle and from above, with the app's own models where the photo was not good enough: node real-round.mjs name folder   → <name>-0..3.jpg, -a0..a1.jpg */
import { writeFileSync, mkdirSync } from 'node:fs'; import { serve } from './real-server.mjs';
const PORT = 8893; process.env.EXTRAS = 'http://127.0.0.1:' + PORT + '/'; const { page, wait } = await import('./extras-kit.mjs'), [id, OUT] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const s = await serve(PORT); let p = null; const rest = () => p.until('return T.v&&!T.v.stage.raf', 40000), shot = async n => { const r = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); writeFileSync(OUT + '/' + id + '-' + n + '.jpg', Buffer.from(r.data, 'base64')); };
try {
  p = await page({ width: 560, height: 420, dpr: 1 }, 'id=' + id); await p.until('return T.ready||T.bad', 110000); if (await p.js('return T.bad')) console.log(await p.js('return T.bad')); console.log(JSON.stringify(await p.js('return T.R.things.map(t=>[t.id,t.kind,t.q,t.good,Object.entries(t.why||{}).map(([k,v])=>k+" "+(+v).toFixed(2)).join(" "),t.at])')));
  const yaw = await p.js('return T.v.stage.to.yaw'); for (const i of [0, 1]) { await p.js(`T.v.stage.to.yaw=${yaw}+${i}*Math.PI;T.v.stage.touch()`); await wait(1200); await rest(); await shot('a' + i); }
  await p.js('T.v.stand(true)'); await wait(1500); await rest(); const y0 = await p.js('return T.v.stage.me.yaw'); for (let i = 0; i < 4; i++) { await p.js(`T.v.stage.me.yaw=${y0}+${i}*Math.PI/2;T.v.stage.me.pitch=-0.14;T.v.stage.touch()`); await wait(200); await rest(); await shot(i); } console.log(p.bad().join('\n') || 'no error');
} catch (e) { console.log(String(e && e.stack || e)); } finally { if (p) await p.close(); s.close(); }

/* node snap-real.mjs [out folder] [how many]: real photographs of rooms from Wikimedia Commons, held in memory only, go through the photo screen;
   for each one a picture of the corners it proposes. Nobody knows the true corners, so a person has to look at the pictures. */
import fs from 'node:fs'; import path from 'node:path'; import { phone, wait } from './phone.mjs';
const [out = 'real', many = 12] = process.argv.slice(2), UA = { headers: { 'User-Agent': 'tool-check/1.0' } }; fs.mkdirSync(out, { recursive: true });
const list = [], seen = new Set();
for (const q of ['incategory:"Living rooms"', 'incategory:"Bedrooms"', 'incategory:"Empty rooms"', 'incategory:"Living rooms in the United States"', 'incategory:"Hotel rooms"', 'incategory:"Interiors of apartments"', 'filetype:bitmap "living room" apartment sofa interior', 'filetype:bitmap intitle:bedroom hotel OR apartment bed window']) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=' + encodeURIComponent(q) + '&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiurlwidth=1280';
  const j = await fetch(u, UA).then(r => r.json()).catch(e => ({ e: String(e) })); const l = Object.values(j.query?.pages || {}).filter(p => p.imageinfo?.[0]?.mime === 'image/jpeg' && p.imageinfo[0].width >= 1280 && !/paint|draw|plan|museum|palace|castle|church|train|boat|storm|pigeon|memorial|MoH|hof|hammock|fabulous|barn|18\d\d|19[0-6]\d/i.test(p.title)); console.log(q, l.length, j.e || j.error?.info || '');
  l.slice(0, 5).forEach(p => { if (!seen.has(p.title)) { seen.add(p.title); list.push({ title: p.title, url: p.imageinfo[0].thumburl, lic: p.imageinfo[0].extmetadata?.LicenseShortName?.value }); } });
}
const pick = list.filter((_, i) => i % Math.max(1, Math.floor(list.length / +many)) === 0).slice(0, +many); console.log('pictures', list.length, 'taken', pick.length);
let n = 0; for (const it of pick) {
  const r = await fetch(it.url, UA); if (!r.ok) { console.log('no', r.status, it.title); continue; } const b64 = Buffer.from(await r.arrayBuffer()).toString('base64');
  const p = await phone({ w: 390, h: 844, dpr: 1.5 }); try {
    await p.visit(); await wait(400);
    await p.js(`const b=Uint8Array.from(atob(${JSON.stringify(b64)}),c=>c.charCodeAt(0)); window.pithami.app.photoIn(new File([b],'room.jpg',{type:'image/jpeg'})); return 1`);
    let t = 0, s = ''; for (; t < 60; t++) { await wait(250); s = await p.js(`return (document.querySelector('#scr')?.innerText||'').replace(/\\s+/g,' ').slice(0,260)`); if (t > 6 && !/Ψάχνω|Κοιτάζω|Διαβάζω|Looking/.test(s) && s) break; }
    await wait(500); fs.writeFileSync(path.join(out, String(n).padStart(2, '0') + '.jpg'), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64')); console.log(String(n).padStart(2, '0'), it.title.slice(5, 75), '|', it.lic, '|', (t * .25).toFixed(1) + ' s |', s.slice(0, 170)); if (p.errors.length) console.log('   errors', p.errors.slice(0, 2)); n++;
  } catch (e) { console.log('stopped', it.title, String(e.message).slice(0, 160)); } finally { await p.end(); }
}
process.exit(0);

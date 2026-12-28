// how wide are the two buttons in the first moments of the photo screen?
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const { phone, wait } = await import('../app/test/phone.mjs');
const { HOME } = await import('../app/test/phone.mjs');
for (const [w, h, calm, dark, lang] of [[390, 844, true, true, 'en'], [390, 844, false, false, 'en'], [390, 844, true, false, 'el']]) {
  const p = await phone({ w, h, touch: true, calm, dark, lang }); await p.visit(HOME); await wait(500);
  await p.js("window.__s=[];const t0=performance.now();(function f(){const b=[...document.querySelectorAll('#scr .foot button')].map(e=>Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).join(' ');const s=Math.round(document.querySelector('#scr').getBoundingClientRect().width)+' | '+b;if(__s.at(-1)?.[1]!==s)__s.push([Math.round(performance.now()-t0),s]);if(performance.now()-t0<2500)requestAnimationFrame(f)})();window.pithami.app.go('snap')");
  await wait(2700); console.log(w, calm, dark, lang, JSON.stringify(await p.js('return window.__s')));
  const r = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); fs.writeFileSync(fileURLToPath(new URL(`size-${lang}-${dark ? 'dark' : 'light'}.jpg`, import.meta.url)), Buffer.from(r.data, 'base64')); await p.end();
}
process.exit(0);

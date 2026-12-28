/* what differs in the list of ideas after "keep" and "undo" */
import { phone, wait, FULL } from './phone.mjs';

const p = await phone({ w: 390, h: 844 }), cards = () => p.js("return [...document.querySelectorAll('.id-card')].map(c=>c.dataset.id)"), ready = () => p.until(() => p.js("const w=document.querySelector('#id-wait');return !!w&&w.hidden"), 12000);
try {
  await p.seed([JSON.parse(JSON.stringify(FULL))], { screen: 'answer' }); const r0 = JSON.stringify(await p.room()); const m0 = await p.js("return JSON.stringify(JSON.parse(localStorage.getItem('pithami.2')).meta)");
  await p.js("window.pithami.app.go('ideas')"); await ready(); const a = await cards(); await p.js("window.pithami.app.go('answer')"); await wait(300); await p.js("window.pithami.app.go('ideas')"); await wait(200); await ready(); const a2 = await cards();
  await p.hit('.id-card'); await wait(500); const b = await p.js("return [...document.querySelectorAll('#panel .main')].map(x=>x.innerText)"); await p.hit('#panel .main'); await wait(900); await ready(); await p.hit('#b-undo'); await wait(300); await ready(); const c = await cards(), r1 = JSON.stringify(await p.room()); await wait(400); const m1 = await p.js("return JSON.stringify(JSON.parse(localStorage.getItem('pithami.2')).meta)");
  console.log('button', b, '\nsame list when opened twice', JSON.stringify(a) === JSON.stringify(a2), '\nroom same', r0 === r1, '\nmeta', m0, '\n    ', m1); console.log(a.join(' '), '\n---\n', c.join(' ')); if (r0 !== r1) console.log(r0, '\n', r1);
} finally { await p.end(); }

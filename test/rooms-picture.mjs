/* "My rooms" opens the person's rooms, also when only a usual size was tapped; a sent picture carries no address and no date, and the name of the app can be left out.
   Needs the server: node serve.mjs 8886. Then: PITHAMI=http://127.0.0.1:8886/ node rooms-picture.mjs [part of a test's name] */
import { run, wait, FULL } from './phone.mjs';
/* everything that is written on a drawing is remembered */
const EAR = "(()=>{window.__said=[];const P=CanvasRenderingContext2D.prototype,f=P.fillText;P.fillText=function(s,...a){if(this.canvas.width>=1000)window.__said.push(String(s));return f.call(this,s,...a)}})()";
const ADDRESS = /pages\.dev|https?:|www\./i, DATE = /\b\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}\b/;
const state = p => p.js("return {word:document.querySelector('#word').textContent,cells:[...document.querySelectorAll('.st-cell')].map(e=>e.textContent),demo:document.querySelectorAll('.st-rm').length}");
const said = p => p.js('const a=window.__said;window.__said=[];return a'), clean = (ok, L, n) => { ok(L.length > 0, n + ': nothing was drawn'); ok(!L.some(s => ADDRESS.test(s)), n + ': an address ' + L.filter(s => ADDRESS.test(s))); ok(!L.some(s => DATE.test(s)), n + ': a date ' + L.filter(s => DATE.test(s))); };
const picture = p => p.js("const i=document.querySelector('#sheet img.pic');if(!i)return null;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);const q=[...g.getImageData(118,c.height-56,1,1).data];return {w:c.width,h:c.height,tape:q[0]>240&&q[1]>190&&q[2]<60}");
const toggle = p => p.js("const b=[...document.querySelectorAll('#sheet button[aria-pressed]')][0];if(!b)return null;const r=b.getBoundingClientRect();return {on:b.getAttribute('aria-pressed'),h:Math.round(r.height),seen:r.top>=0&&r.bottom<=innerHeight,focus:document.activeElement===b,word:b.textContent}");
const sheetUp = async p => { await p.until(() => p.js("return !!document.querySelector('#sheet.in img.pic')")); await wait(600); }, menu = async (p, word) => { await p.hit('#b-more'); await wait(400); await p.hit(word); };

const tests = {
  async 'my rooms: a room with a usual size is there, not the example home'(mk, ok) {
    const p = await mk(); await p.visit(); await wait(500); await p.hit('#b-fit'); await wait(500); await p.hit('.st-usual .b:nth-child(2)'); await wait(200); await p.hit('#b-next'); await wait(500); ok(await p.screen() === 'door', 'at the door ' + await p.screen());
    await menu(p, 'Τα δωμάτιά μου'); await wait(900); const s = await state(p); ok(s.word === 'Τα δωμάτιά μου', s.word); ok(s.demo === 0, 'the example home opened'); ok(s.cells.length === 2, 'cells ' + s.cells); ok(/14/.test(s.cells[0]), 'its size ' + s.cells[0]);
    await p.js("history.back()"); await wait(600); ok(await p.screen() === 'door', 'back to the door ' + await p.screen()); await p.close();
  },
  async 'my rooms: its own title from the menu, the usual one when coming back later'(mk, ok) {
    const p = await mk({ lang: 'en' }); await p.seed([FULL, { ...FULL, id: 'mfull2', name: 'Cottage' }]); await wait(400); await p.js("window.pithami.app.go('answer')"); await wait(600); await menu(p, 'My rooms'); await wait(900); let s = await state(p); ok(s.word === 'My rooms' && s.cells.length === 3 && s.cells.some(c => /Cottage/.test(c)), JSON.stringify(s));
    await p.hit('.main'); await wait(500); ok(await p.screen() === 'answer', 'goes on ' + await p.screen()); await p.js("window.pithami.app.go('home')"); await wait(700); s = await state(p); ok(s.word === 'Your home', s.word); await p.close();
  },
  async 'a stranger still sees the example home'(mk, ok) { const p = await mk(); await p.visit(); await wait(600); const s = await state(p); ok(s.demo === 6 && !s.cells.length, JSON.stringify(s)); await p.close(); },
  async 'sent picture: no address, no date; the name of the app goes with one tap'(mk, ok) {
    const p = await mk({ before: EAR }); await p.seed([FULL]); await p.js("window.pithami.app.go('answer')"); await wait(900); await said(p); await menu(p, 'Στείλε εικόνα'); await sheetUp(p); let L = await said(p), t = await toggle(p), i = await picture(p); clean(ok, L, 'picture'); ok(L.includes('Πιθαμή') && i.tape, 'the name is part of the picture at first ' + JSON.stringify(i)); ok(t && t.on === 'false' && t.h >= 44 && t.seen, 'button ' + JSON.stringify(t));
    await p.hit('#sheet button[aria-pressed]'); await wait(300); await sheetUp(p); await wait(400); L = await said(p); t = await toggle(p); i = await picture(p); clean(ok, L, 'clean picture'); ok(!L.includes('Πιθαμή') && !i.tape && i.w === 1080 && i.h === 1350, 'the name is gone ' + JSON.stringify(i)); ok(t.on === 'true' && t.focus, 'pressed and still focused ' + JSON.stringify(t));
    await p.js('location.reload()'); await wait(1800); await p.js("window.pithami.app.go('answer')"); await wait(600); await said(p); await menu(p, 'Στείλε εικόνα'); await sheetUp(p); L = await said(p); ok(!L.includes('Πιθαμή'), 'the choice is remembered'); await p.hit('#sheet button[aria-pressed]'); await wait(300); await sheetUp(p); L = await said(p); ok(L.includes('Πιθαμή'), 'and can be taken back'); await p.close();
  },
  async 'small phones: the button for the name is free, not under the lower row'(mk, ok) {
    for (const [w, h] of [[320, 568], [320, 640], [375, 667], [844, 390]]) { const p = await mk({ w, h }); await p.seed([FULL]); await p.js("window.pithami.app.go('answer')"); await wait(700); await menu(p, 'Στείλε εικόνα'); await sheetUp(p); const s = await p.js("const b=document.querySelector('#sheet button[aria-pressed]').getBoundingClientRect(),n=[...document.querySelectorAll('#sheet a[download],#sheet a')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);return {end:Math.round(b.bottom),row:Math.round(Math.min(...n.map(r=>r.top))),wide:document.documentElement.scrollWidth-innerWidth}"); ok(s.end <= s.row && s.wide <= 0, w + 'x' + h + ' ' + JSON.stringify(s)); }
  },
  async 'card for the shop: no address, no date'(mk, ok) {
    const p = await mk({ before: EAR }); await p.seed([FULL]); await p.js("const m=await import('./js/shop-card.js'),S=window.pithami.app.S,L=[];for(const it of S.room.items)L.push(await m.facts(it));window.__said=[];m.picture(L)"); const L = await said(p); clean(ok, L, 'card'); ok(L.some(s => /cm|εκ/.test(s)), 'the unit is still there'); await p.close();
  },
  async 'picture from the colours screen: the name can be left out'(mk, ok) {
    const p = await mk({ before: EAR }); await p.seed([FULL]); await p.js("const m=await import('./js/three/shot.js'),o={form:'tall',title:'A',left:'4,20 × 3,40 m',small:'14 m²',samples:[],words:['a','b'],flat:true};window.__said=[];await m.shot(window.pithami.app.S.room,{...o,mark:''});window.__a=window.__said;window.__said=[];await m.shot(window.pithami.app.S.room,{...o,mark:'Πιθαμή'})"); const b = await said(p), a = await p.js('return window.__a'); clean(ok, a, 'look'); ok(!a.includes('Πιθαμή') && b.includes('Πιθαμή'), 'mark ' + a + ' | ' + b); await p.close();
  }
};
await run(tests);

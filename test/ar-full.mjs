/* Furniture in the real room when the phone finds no floor by itself (a plain floor in the evening): it is stood on the floor instead. node ar-full.mjs [folder for pictures] */
import { page, wait, ok, done } from './extras-kit.mjs';
const out = process.argv[2], say = p => p.js('const s=document.querySelector(".ar-say");return s&&s.textContent'), st = p => p.js('const r=document.querySelector(".ar");return r?r.dataset.state+(r.querySelector(".ar-bar .main").disabled?" grey":""):"gone"');
const btn = async (p, sel) => { const r = await p.js(`const b=document.querySelector('${sel}').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]`); await p.tap(...r); await wait(120); };
for (const [w, h, lang, touch] of [[390, 780, 'en', /touches/], [360, 640, 'el', /Ακουμπάει/], [844, 390, 'el', /Ακουμπάει/]]) {
  console.log(`${w} × ${h} ${lang}`); const p = await page({ width: w, height: h }, 'go=none&lang=' + lang); try {
    await p.js('const f=await import("/extras-fakexr.js");X.blank=true;X.table=null;X.cam.pitch=-.6'); await p.js('T.go("ar")'); await p.until('return T.ready==="ar"'); await wait(500); await btn(p, '#main .x-btn'); await p.until('return X.frames>3'); ok(await st(p) === 'look grey', 'at first: "' + await say(p) + '"');
    await p.until('return !document.querySelector(".ar .main").disabled', 9000); const word = await p.js('return document.querySelector(".ar .main").textContent'); ok(touch.test(word), 'then a way on: "' + await say(p) + '" [' + word + ']'); if (out) await p.shot(`${out}/arfull-${w}.png`); const lay = await p.js('return [...document.querySelectorAll(".ar button:not([hidden]),.ar-say")].map(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5&&b.scrollWidth<=b.clientWidth+1})'); ok(lay.every(Boolean), 'everything fits');
    await btn(p, '.ar .main'); ok(await st(p) === 'look' && /κάτω|Lower/.test(await say(p)), 'tapped in the air: "' + await say(p) + '"'); await p.js('X.cam.y=X.floor+.13'); await wait(900); await btn(p, '.ar .main'); await p.js('X.cam.y=0'); await wait(250); ok(/^aim/.test(await st(p)), 'stood on the floor: "' + await say(p) + '"');
    await p.tap(w / 2, h * 0.52); await wait(200); ok(await st(p) === 'stand', 'and the piece stands there'); await btn(p, '.ar-x'); await wait(200); ok(await st(p) === 'gone' && !p.bad().length, 'closed, no errors ' + p.bad());
  } finally { await p.close(); }
}
done();

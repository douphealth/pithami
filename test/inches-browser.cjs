/* A phone set to American English measures in inches. What is typed must become exactly those centimetres,
   and one press of + must be one inch: by finger, and by keyboard or screen reader. */
const assert=require('node:assert/strict');
const http=require('node:http');
const {chromium}=require('playwright');
const near=(a,b,what)=>assert(Math.abs(a-b)<=.051,what+': '+a+' is not '+b);

async function run(){
  const {serve}=await import('./serve.mjs');
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
  const errors=[];
  try {
    for(const width of [320,390]) {
      const c=await b.newContext({viewport:{width,height:780},isMobile:true,hasTouch:true,locale:'en-US',serviceWorkers:'block'});
      const p=await c.newPage();
      p.setDefaultTimeout(10000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto('http://127.0.0.1:'+server.address().port+'/en/');
      await p.waitForFunction(()=>window.pithami?.ready);
      await p.tap('#b-fit');
      for(const [k,v] of Object.entries({W:'132.5',D:'118',w:'36.25',d:'33'})) await p.fill('#q-'+k,v);
      await p.tap('.q-edit .main');
      assert.match(await p.locator('.q-dims').innerText(),/36\.25/);

      await p.tap('#b-door');
      await p.waitForSelector('#wa-w');
      const r=await p.evaluate(()=>{const r=pithami.app.S.room;return [...r.poly[2],r.items[0].w,r.items[0].d];});
      [132.5,118,36.25,33].forEach((v,i)=>near(r[i],v*2.54,'typed '+v+' in'));

      const door=()=>p.evaluate(()=>pithami.app.S.meta[pithami.app.S.room.id].way.list[0].w);
      await p.fill('#wa-w','28');
      await p.locator('#wa-w').blur();
      near(await door(),28*2.54,'door 28 in');
      const plus=p.locator('.tb',{has:p.locator('#wa-w')}).locator('.stp').last();
      assert.match(await plus.getAttribute('aria-label'),/1 inch/);
      await plus.tap();
      assert.equal(await p.inputValue('#wa-w'),'29');
      near(await door(),29*2.54,'+ by finger');
      await plus.focus();
      await p.keyboard.press('Enter');
      assert.equal(await p.inputValue('#wa-w'),'30');
      near(await door(),30*2.54,'+ by keyboard');

      const wide=await p.evaluate(()=>[...document.querySelectorAll('#scr *, #panel *')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.strip')).map(e=>e.tagName+'.'+e.className));
      assert.deepEqual(wide,[],width+'px');
      await c.close();
      console.log(width+'px inches: typed sizes, finger and keyboard steps are exact');
    }
    assert.deepEqual(errors,[]);
  } finally { await b.close(); server.close(); }
}
run().catch(e=>{console.error(e);process.exit(1);});

/* A trial is disposable. Only the explicit 2D handoff may change the room list. */
const assert=require('node:assert/strict');
const http=require('node:http');
const {chromium}=require('playwright');

async function run(){
  const {serve}=await import('./serve.mjs');
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+server.address().port;
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']});
  const errors=[];
  try {
    for(const [width,height] of [[320,640],[390,844],[844,390],[1366,800]]) {
      const touch=width<1000;
      const c=await b.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,locale:touch?'en-US':'en-GB',
        serviceWorkers:'block',reducedMotion:'reduce'});
      const p=await c.newPage();
      p.setDefaultTimeout(10000);
      p.on('pageerror',e=>errors.push(e.message));
      c.on('request',r=>{if(r.method()!=='GET'||!r.url().startsWith(root+'/')||r.url().includes('/see/')) errors.push(r.url())});
      const canvas=p.locator('#q-plan'), fit=p.locator('#b-fit');
      const room=()=>p.evaluate(()=>JSON.stringify(pithami.app.S.room));
      const label=()=>canvas.getAttribute('aria-label');
      const press=s=>touch?p.locator(s).tap():p.locator(s).click();
      const bounds=async()=>{
        // the first visit shows the room, the pieces, the answer and both ways in at once; the drawing stands below. Nothing may run out to the side
        const clipped=await p.evaluate(()=>[...document.querySelectorAll('#top,#pic,#q-plan,#b-fit,#b-capture,#panel,#q-result,.q-actions,.q-presets,.q-dims,#play,#story')].filter(e=>{
          const r=e.getBoundingClientRect(), low=document.querySelector('#app.land') && e.matches('#q-plan,#panel,.q-actions,.q-dims,#play,#story');
          return !r.width||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||(!low&&r.bottom>innerHeight+1)||e.scrollWidth>e.clientWidth+1;
        }).map(e=>[e.id||e.className,e.getBoundingClientRect().toJSON()]));
        assert.deepEqual(clipped,[],width+'px '+JSON.stringify(clipped));
      };
      await p.goto(root+'/en/');
      await canvas.waitFor();
      await p.waitForFunction(()=>document.querySelector('#q-plan')?.width>1 && window.pithami?.ready);
      await bounds();
      const ms=Math.round(await p.evaluate(()=>performance.now()));
      assert(!await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>/\/(three\/|views\.js|brain-worker\.js|screens\/snap\.js)/.test(e.name) && !document.querySelector('link[data-next][href="'+new URL(e.name).pathname+'"]'))));
      assert.equal(await p.locator('#b-tools').count(),1);
      const shell=await room();
      await press('[data-piece=bed]');
      await press('#q-rotate');
      assert.match(await label(),/90°/);
      await press('.q-actions button:first-child');
      assert.match(await label(),/0°/);
      const start=await label();
      await canvas.press('ArrowLeft');
      assert.notEqual(await label(),start);
      await canvas.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); const rect=await canvas.boundingBox();
      await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
      await p.mouse.down();
      await p.mouse.move(rect.x+rect.width*.30,rect.y+rect.height*.25,{steps:5});
      await p.mouse.up();
      const moved=await label();
      await press('.q-actions button:first-child');
      assert.notEqual(await label(),moved);
      await p.evaluate(()=>{document.querySelector('#app').scrollTop=0}); await press('#b-lang');
      await bounds();
      assert.equal(await p.locator('html').getAttribute('lang'),'el');
      await fit.click();
      assert.deepEqual(await p.locator('.q-units button').allTextContents(),['εκ.','μ.','ίντσες']);
      await p.keyboard.press('Escape');
      await press('#b-lang');
      assert.equal(await room(),shell);
      console.log('PASS',width+'x'+height,'first trial ready at',ms+'ms on loopback, both languages, rotate, drag and undo');
      if (width===320||width===844) { await c.close(); continue; }

      // an American phone starts in inches, every other one in centimetres
      assert.match(await p.locator('.q-dims').innerText(),touch?/126 × 102\.5 in/:/320 × 260 cm/);
      await press('[data-piece=wardrobe]'); await fit.click();
      assert.deepEqual(await p.locator('.q-units button').allTextContents(),['cm','m','in']);
      assert.equal(await p.locator('.q-units [aria-pressed=true]').innerText(),touch?'in':'cm');
      await p.getByRole('button',{name:'cm',exact:true}).click();
      const fill=(k,s)=>p.locator('#q-'+k).fill(s);
      await fill('W','0'); await press('.q-full');
      assert.equal(await p.locator('#q-W').getAttribute('aria-invalid'),'true');
      await fill('W','320'); await fill('H','220'); await press('.q-full');
      assert.match(await p.locator('.q-limit').innerText(),/other height/); // one height is taken, and what is missing is said
      await press('.q-dims button:first-child');
      await fill('h','240'); await fill('w','120'); await fill('d','55');
      await p.getByRole('button',{name:'m',exact:true}).click();
      assert.equal(await p.locator('#q-H').inputValue(),'2.2');
      await fill('h','2,4'); await press('.q-units button:nth-child(3)');
      await press('.q-units button:first-child');
      assert.equal(await p.locator('#q-h').inputValue(),'240');
      await press('.q-full');
      assert.match(await p.locator('#q-result').innerText(),/20 cm too tall/);
      assert.equal(await room(),shell);
      await fit.click();
      await p.waitForFunction(()=>pithami.app.S.screen==='answer' && document.querySelector('#sub').textContent.includes('Too tall by 20 cm'));
      const original=JSON.parse(await room());
      assert.equal(original.openings.length,0);
      assert.deepEqual([original.items[0].h,original.h],[240,220]);
      await press(touch?'#b-3d':'#views [data-v="3d"]');
      const view=p.locator('#three canvas').first();
      await view.waitFor();
      await p.locator('#preview-controls').waitFor();
      assert(!await p.locator('#scr').isVisible());
      const box=await view.boundingBox();
      await p.mouse.move(box.x+box.width*.5,box.y+box.height*.5); await p.mouse.down();
      await p.mouse.move(box.x+box.width*.75,box.y+box.height*.65,{steps:7});await p.mouse.up();
      for(const key of ['r','ArrowRight','Delete','Control+z']) await p.keyboard.press(key);
      assert.deepEqual(JSON.parse(await room()),original);
      await press('#preview-controls button');
      await p.locator('#scr').waitFor();
      await p.goto(root+'/en/#quick');
      await canvas.waitFor();
      await press('[data-piece=desk]'); await fit.click();
      await fill('H',''); await fill('h',''); await press('.q-full'); await fit.click();
      await p.waitForFunction(()=>pithami.app.S.screen==='answer');
      await p.reload();
      await p.waitForFunction(()=>window.pithami?.ready);
      const saved=await p.evaluate(()=>pithami.app.S.rooms);
      assert.equal(saved.length,2);
      const old=saved.find(r=>r.id===original.id);
      assert.equal(old.items[0].id,original.items[0].id);
      assert.deepEqual([old.h,old.items[0].h],[220,240]);
      assert(saved.some(r=>r.id!==original.id && r.items[0]?.kind==='desk'));
      console.log('PASS',width+'px','validation, units, height rejection, read-only 3D and retaining both rooms after reload');
      await c.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

/* Exercise guide links with and without JS, both languages, narrow touch and desktop. */
const assert=require('node:assert/strict');
const http=require('node:http');
const {chromium}=require('playwright');
const routes={
  'furniture-fit':'quick','door-clearance':'way','room-planner':'kinds',
  'paint-flooring':'materials','floor-plan':'trace','photo-estimate':'snap','room-scan':'scan'
};
async function check(){
  const {serve}=await import('./serve.mjs');
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+server.address().port;
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']});
  const unexpected=[];
  try {
    for(const mobile of [true,false]){
      const ctx=await b.newContext({viewport:mobile?{width:320,height:640}:{width:1366,height:800},
        isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce'});
      const p=await ctx.newPage();
      p.setDefaultTimeout(25000);
      p.on('pageerror',e=>unexpected.push(e.message));
      p.on('response',r=>{if(r.status()>=400)unexpected.push(r.url()+' '+r.status())});
      ctx.on('request',r=>{if(r.url().includes('/see/') || r.method()==='POST')unexpected.push(r.url())});
      for (const locale of ['el','en']){
        const base=root+'/'+locale+'/';
        await p.goto(base);
        await p.locator('#b-tools').click();
        const indexes=await p.locator('.q-lab nav a').evaluateAll(as=>as.map(a=>a.href).sort());
        assert.deepEqual(indexes,Object.keys(routes).map(slug=>base+slug+'/').sort());
        for (const [slug,goal] of Object.entries(routes)){
          const url=base+slug+'/';
          await p.goto(url);
          assert.equal(await p.locator('html').getAttribute('lang'),locale);
          assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),url.replace(root,'https://pithami.pages.dev'));
          assert.equal(await p.getByRole('heading',{level:1}).count(),1);
          assert.equal(await p.locator('link[rel=alternate][hreflang]').count(),3);
          assert.equal(await p.locator('script').count(),0);
          const cta=p.locator('a.open');
          assert.equal(await cta.getAttribute('href'),'/'+locale+'/#'+goal);
          await cta.focus();await p.keyboard.press('Enter');
          const expected=goal==='quick'?'home':goal;
          await p.waitForFunction(k=>window.pithami?.app?.S.screen===k && document.querySelector('#app')?.dataset.screen===k,expected);
          if(goal==='quick') await p.locator('#q-plan').waitFor();
          await p.waitForFunction(()=>document.querySelector('#word')?.textContent.length && document.querySelector('#live')?.textContent.length);
          const ui=await p.evaluate(()=>{
            const live=document.querySelector('#live').textContent;
            const word=document.querySelector('#word').textContent;
            return {word,live,lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth>innerWidth,
              duplicateIds:[...document.querySelectorAll('[id]')].map(e=>e.id).filter((id,i,all)=>id && all.indexOf(id)!==i)};
          });
          assert.equal(ui.lang,locale);
          assert(ui.live.includes(ui.word),JSON.stringify({slug,ui}));
          assert(!ui.overflow,slug);
          assert.deepEqual(ui.duplicateIds,[],slug);
          if(locale==='el') assert(/[Α-ω]/.test(ui.word),ui.word);
          else assert(!/[Α-ω]/.test(ui.word),ui.word);
          await p.getByRole('heading',{level:1}).first().waitFor();
          assert.equal(await p.getByRole('heading',{level:1}).count(),1,slug);
          console.log('PASS',mobile?'touch':'desktop',locale,slug,expected);
        }
      }
      await ctx.close();
    }
    assert.deepEqual(unexpected,[]);
  }finally{await b.close();server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});

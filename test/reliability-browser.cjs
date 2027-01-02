/* Isolated loopback fixture. The two update generations exist only in the HTTP response. */
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {chromium} = require('playwright');
const read = f=>fs.readFileSync(path.join(__dirname,'../site',f),'utf8');
const sw = read('sw.js'), version = sw.match(/const V = '([^']+)'/)[1];
const coreBlock = sw.match(/const CORE = \[([\s\S]*?)\];/);
const count = coreBlock ? (coreBlock[1].match(/'[^']+'/g)||[]).length : (sw.match(/: 'sha256-/g)||[]).length;
const changed = read('app.css')+'\n/* fixture */\n';
const digest = s=>'sha256-'+crypto.createHash('sha256').update(s).digest('base64');
const hits=[], errors=[];
let generation=0, origin, browser, server;
async function start() {
  const {serve,headersFor}=await import('./serve.mjs');
  server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://localhost').pathname;
    hits.push([req.method,u]);
    if (generation && ['/sw.js','/app.css'].includes(u)) {
      let body=sw.replace(version,version+'-test'+generation);
      if (generation===2) body=body.replace(digest(read('app.css')),digest(changed));
      const css=u.endsWith('.css');
      res.writeHead(200,{...headersFor(u),'Content-Type':css?'text/css':'text/javascript'});
      return res.end(css ? changed : body);
    }
    serve(req,res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME||undefined,
    args:['--enable-unsafe-swiftshader',...(process.env.NO_SANDBOX?['--no-sandbox']:[])]});
}
async function page(mobile,opts={}) {
  const ctx=await browser.newContext({locale:'en-GB',viewport:mobile?{width:390,height:844}:{width:1400,height:930},isMobile:mobile,hasTouch:mobile,...opts});
  const p=await ctx.newPage();
  p.setDefaultTimeout(30000);
  p.on('response',res=>{if(res.status()>=400)console.error('HTTP error',res.status(),res.url().slice(0,120))});
  p.on('requestfailed',req=>{if(!generation && req.failure()?.errorText!=='net::ERR_ABORTED')console.error('Network error',req.failure(),req.url().slice(0,100))});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,480))});
  ctx.on('request',r=>{if (r.url().startsWith('http') && (!r.url().startsWith(origin+'/') || r.method()!=='GET' && r.method()!=='HEAD')) errors.push('Unexpected request '+r.method()+' '+r.url().slice(0,95))});
  return p;
}
async function launch(p) {
  await p.goto(origin+'/en/');
  await p.waitForSelector('#q-plan');
  assert.equal(await p.locator('h1').count(),1);
  assert.match(await p.locator('h1').innerText(),/Will this sofa fit\?/);
  assert(await p.locator('#live[role=status][aria-live=polite][aria-atomic=true]').count());
  assert(!await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>/\/(see|views\.js|brain-worker\.js|screens\/snap\.js)/.test(new URL(e.name).pathname))));
}
async function sync(p) {
  const [word,sub,live,overflow]=await p.evaluate(()=>[...['word','sub','live'].map(id=>document.getElementById(id).textContent),document.documentElement.scrollWidth>innerWidth]);
  assert(word && live.includes(word) && live.includes(sub),JSON.stringify({word,sub,live}));
  assert(!overflow,'page wider than viewport');
  return live;
}
const go=(p,name)=>p.evaluate(s=>{pithami.app.go(s)},name);
async function room(p) {
  await p.locator('#b-tools').click();
  await p.getByRole('button',{name:'Detailed room plan'}).click();
  await p.locator('#room-h').fill('220');
  await p.locator('#room-h').press('Tab');
  await p.locator('#ceiling-edit input[type=checkbox]').check();
  assert.equal(await p.evaluate(()=>pithami.app.S.room.h),220);
  await p.evaluate(async()=>{
    const a=pithami.app,r=a.S.room,{make}=await import('/js/fit.js');
    r.name='Persist fixture';
    Object.assign(r.openings[0],{w:80,h:150,confirmed:true});
    r.guess.door=false;
    const it=make('wardrobe',{w:110,d:50,h:240,x:200,y:140});
    r.items=[it]; a.S.sel=it.id; a.changed(); a.go('answer');
    (await import('/js/store.js')).flush();
  });
  await p.getByText('Too tall by 20 cm',{exact:true}).first().waitFor();
  assert.match(await sync(p),/Too tall by 20 cm.*Measured/);
  assert(await p.locator('#plan').isVisible());
  await go(p,'way');
  await p.waitForSelector('#wa-limit').catch(async e=>{console.error(await p.evaluate(()=>[location.pathname,pithami.app.S.screen,document.body.innerText.slice(0,320)]));throw e});
  assert.deepEqual(await p.evaluate(()=>['wa-w','wa-h'].map(id=>document.getElementById(id).value)),['80','150']);
  assert.match(await sync(p),/Limiting obstacle #1/);
  await p.locator('.carton-edit').click();
  const inputs=p.locator('.carton-row input');
  await p.getByText('Add carton',{exact:true}).click();
  await p.getByText('Use this',{exact:true}).click();
  assert.equal(await p.locator('.carton-row [aria-invalid=true]').count(),6);
  for(const [i,n] of [40,45,230,75,160,200].entries()) await inputs.nth(i).fill(String(n));
  await p.getByText('Use this',{exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('#wa-limit')?.textContent.includes('Carton 2'));
  assert.match(await sync(p),/Carton 2/);
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.state),'no');
  assert.match(await p.locator('#wa-how').innerText(),/Carton 1.*Passes/);
  await p.locator('#wa-h').fill('200');await p.locator('#wa-h').press('Tab');
  await p.waitForFunction(()=>document.documentElement.dataset.state==='tight');
  assert.match(await sync(p),/Only just/);
  await p.locator('#wa-h').fill('150');await p.locator('#wa-h').press('Tab');
  await p.waitForFunction(()=>document.documentElement.dataset.state==='no');
  await go(p,'shop');await p.waitForFunction(()=>document.getElementById('sub').textContent.includes('Too tall'));
  assert.match(await sync(p),/Too tall by 20 cm.*Carton 2/);
  assert.match(await p.locator('#wa-nums').innerText(),/80 × 150/);
  await go(p,'answer');
  await p.waitForFunction(()=>document.getElementById('sub').textContent.includes('Too tall'));
}
async function photo() {
  const p=await page(true);
  await p.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:undefined}));
  await launch(p); await go(p,'snap');await p.waitForSelector('#sn-file',{state:'attached'});
  await p.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=900;c.height=680;
    const g=c.getContext('2d');g.fillStyle='#999';g.fillRect(0,0,c.width,c.height);
    const f=new File([await new Promise(r=>c.toBlob(r))],'wall.png',{type:'image/png'});
    pithami.app.photoIn(f);
  });
  // Some decoders reject uniform images before a model is even offered.
  const refused = p.getByRole('button',{name:'Review the corners'});
  const consent = p.getByText(/Load \d+ MB\?/).first();
  await refused.or(consent).first().waitFor();
  if (await refused.isVisible()) {
    assert.match(await p.locator('body').innerText(),/Wall boundaries unknown/);
    assert(!hits.some(([,u])=>u.startsWith('/see/')));
    await refused.click();
  }
  await consent.waitFor();
  await p.getByText('Go on without it',{exact:true}).click();
  await p.locator('.sn-check').waitFor();
  assert.match(await sync(p),/Walls unconfirmed.*unknown/);
  assert(await p.getByRole('button',{name:'Next',exact:true}).isDisabled());
  assert(!await p.locator('body').innerText().then(s=>/measured/i.test(s)));
  await p.getByRole('button',{name:'Enter dimensions',exact:true}).click();
  await p.waitForSelector('#room-h');
  assert.equal(await p.evaluate(async()=>{
    const {brain}=await import('/js/brain.js');
    try{await brain.start({only:'names',threads:1});return 'UNGUARDED'}catch(e){return e.message}
  }),'net permission');
  assert(!hits.some(([,u])=>u.startsWith('/see/')));
  console.log('PASS failed photo, unknown connection, manual entry and worker refusal');
  await p.context().close();
  const q=await page(false);
  await launch(q);await go(q,'snap');await q.waitForSelector('#sn-file',{state:'attached'});
  await q.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=900;c.height=680;
    const g=c.getContext('2d');g.fillStyle='#ccc';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#222';g.lineWidth=5;g.strokeRect(180,120,540,420);
    for(const [x,y,a,b] of [[180,120,0,0],[720,120,900,0],[720,540,900,680],[180,540,0,680]]){
      g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
    }
    const f=new File([await new Promise(r=>c.toBlob(r))],'room.png',{type:'image/png'});
    pithami.app.photoIn(f);
  });
  await q.getByText('Go on without it',{exact:true}).click();
  await q.locator('.sn-check').waitFor();
  if (await q.locator('.sn-check input').first().isDisabled()) {
    await q.locator('#tr canvas').press('Enter');
    await q.locator('#tr canvas').press('ArrowRight');
    await q.locator('.sn-check input:enabled').first().waitFor();
  }
  const inputs=q.locator('.sn-check input'), next=q.getByRole('button',{name:'Next',exact:true});
  assert.equal(await inputs.count(),4);
  for(let i=0;i<4;i++){assert(await next.isDisabled());await inputs.nth(i).check()}
  assert(await next.isEnabled());await inputs.nth(1).uncheck();assert(await next.isDisabled());
  await inputs.nth(1).check();await next.click();
  await q.waitForFunction(()=>pithami.app.S.screen==='got');
  await q.getByText(/Estimated|Photo estimate/).first().waitFor();
  assert(!hits.some(([,u])=>u.startsWith('/see/')));
  console.log('PASS four confirmed corners, metered connection and estimated result');
  await q.context().close();
}
async function loadModels() {
  const p=await page(true);await launch(p);await ready(p);
  assert(await p.evaluate(async()=>{
    const {brain}=await import('/js/brain.js');
    (await import('/js/model-access.js')).allowModels();
    await brain.start({threads:1});
    const result=brain.boxes;brain.stop();return result;
  }));
  assert.equal(new Set(hits.filter(([,u])=>u.startsWith('/see/')).map(([,u])=>u)).size,7);
  await p.context().setOffline(true);
  assert(await p.evaluate(async()=>{
    const {brain}=await import('/js/brain.js');
    await brain.start({only:'names',threads:1});brain.stop();return true;
  }));
  await p.context().setOffline(false);
  const permissions=await p.evaluate(async()=>{
    const worker=new Worker('/js/see-worker.js',{type:'module'});
    const warm=consent=>new Promise((resolve,reject)=>{
      worker.onerror=e=>reject(Error(e.message));
      worker.onmessage=({data})=>{if(data.id)resolve(data.error || data.out)};
      worker.postMessage({id:1,name:'warm',args:{consent}});
    });
    try{return [await warm(false),await warm(true)]}finally{worker.terminate()}
  });
  assert.deepEqual(permissions,['net permission',true]);
  assert.equal(new Set(hits.filter(([,u])=>u.startsWith('/see/')).map(([,u])=>u)).size,10);
  await p.context().close();
  console.log('PASS secondary furniture detector permission and WASM initialization');
  console.log('PASS real model downloads with consent and cached offline restart');
}
async function reports(p) {
  const result=await p.evaluate(async()=>{
    const {solve,road}=await import('/js/screens/way.js');
    const card=await import('/js/shop-card.js'), print=await import('/js/print.js');
    const {firstRoom,make}=await import('/js/fit.js');
    const a=pithami.app,r=firstRoom(720,550);r.h=220;r.guess.height=false; /* typed: only then is a piece too tall */
    r.items=Array.from({length:17},(_,i)=>make('wardrobe',{w:90+i,d:50,h:i===16?240:180,x:90+130*(i%5),y:65+115*Math.floor(i/5)}));
    a.use(r);
    const w=road();w.list=Array.from({length:13},(_,i)=>({kind:'door',w:i===11?72:120,h:i===11?150:230,set:{w:1,h:1}}));
    w.cartons={[r.items[16].id]:[[30,50,210],[75,160,200]]};
    const list=r.items.map((it,i)=>({it,max:i===16?0:100,dims:[it.w,it.d,it.h],state:i===16?'no':'fits',way:solve(it,w)}));
    const rows=card.reportRows(list);
    const drawn=[],proto=CanvasRenderingContext2D.prototype,old=proto.fillText;
    proto.fillText=function(t,...args){drawn.push(String(t));return old.call(this,t,...args)};
    const docs=[];
    try{
      const pocket=card.pocket(list,{},'a4');
      const missing=rows.filter(([t])=>!drawn.includes(t));
      for(const doc of [pocket,print.pages(r,'a4').out]){
        const b=await print.pdf(doc,'a4'), head=await b.slice(0,1250).text();
        docs.push([doc.length,b.size,head.startsWith('%PDF'),head.includes('/Count '+doc.length+' ')]);
        for(const cv of doc)cv.width=1;
      }
      return {docs,missing,rows:rows.map(([t])=>t),hot:rows.filter(([,h])=>h).map(([t])=>t),tall:drawn.filter(t=>t.includes('Too tall')).length};
    }finally{proto.fillText=old}
  });
  assert.equal(result.rows.filter(t=>/^\d+\. /.test(t)).length,17);
  assert.equal(result.rows.filter(t=>/^#\d+ /.test(t)).length,13);
  assert(result.hot.some(t=>t.includes('Limiting obstacle #12') && t.includes('Carton 2')));
  assert(result.hot.some(t=>t.startsWith('#12 ')&&t.includes('150')));
  assert(result.rows.some(t=>t.startsWith('17.') && t.includes('Too tall by 20 cm') && t.includes('Estimated')));
  assert(!result.rows.some(t=>t.includes('undefined')));
  assert.deepEqual(result.missing,[]);
  for (const [n,size,header,countOk] of result.docs) assert(n>=2 && size>5000 && header && countOk);
  assert(result.tall>=2);
  console.log('PASS 17 items, 13 obstacles, #12 limiting, carton 2, PDF page counts',result.docs.map(d=>d[0]));
}
async function ready(p) {
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 40000 });
  await p.evaluate(() => navigator.serviceWorker.ready);
}
async function updates(p){
  await ready(p);
  const current=await p.evaluate(async v=>(await (await caches.open(v)).keys()).map(q=>new URL(q.url).pathname),version);
  if(current.length<count)console.log('cache',await p.evaluate(()=>caches.keys()),'missing',count-current.length);
  assert(current.length>=count,'core shell precached');
  const state=()=>p.evaluate(async()=>{
    const timeout=new Promise((_,no)=>setTimeout(()=>no(Error('No update event')),30000));
    const r=await navigator.serviceWorker.getRegistration();
    const seen=new Promise(resolve=>{
      r.addEventListener('updatefound',()=>{
        const w=r.installing;
        w.addEventListener('statechange',()=>{if(['redundant','installed'].includes(w.state))resolve(w.state)});
      },{once:true});
    });
    await r.update();return Promise.race([timeout,seen]);
  });
  generation=1;
  assert.equal(await state(),'redundant');
  const keys=()=>p.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('pithami2-')));
  assert.deepEqual(await keys(),[version]);
  assert.equal(await p.evaluate(async()=> (await (await fetch('/app.css')).text()).includes('/* fixture */')),false);
  generation=2;
  assert.equal(await state(),'installed');
  await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting);
  const reload=p.waitForEvent('load',{timeout:35000});
  await p.evaluate(async()=> (await navigator.serviceWorker.getRegistration()).waiting.postMessage('go'));
  await reload;
  await p.waitForFunction(()=>window.pithami?.app?.S.rooms.some(r=>r.name==='Persist fixture'));
  assert.deepEqual(await keys(),[version+'-test2']);
  assert(await p.evaluate(async()=> (await (await fetch('/app.css')).text()).includes('/* fixture */')));
  console.log('PASS corrupted update rejected, valid update activated, local room retained');
  // Deliberately cache Greek guides pack before testing offline localized guide navigation.
  const packed = await p.evaluate(() => new Promise(res => {
    const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data);
    navigator.serviceWorker.controller.postMessage({ pack: 'guides-el' }, [ch.port2]);
  }));
  assert(packed.ok && packed.cached > 0, JSON.stringify(packed));
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForFunction(()=>window.pithami?.app?.S.rooms.some(r=>r.name==='Persist fixture'));
  const check=await p.evaluate(async()=>{
    const a=pithami.app,room=a.S.rooms.find(r=>r.name==='Persist fixture');
    a.use(room);a.S.sel=room.items[0].id;a.go('answer');
    const w=(await import('/js/screens/way.js')).road();
    return [room.h,room.openings[0].h,w.cartons[room.items[0].id].length,room.guess.verified];
  });
  assert.deepEqual(check,[220,150,2,true]);
  await p.waitForFunction(()=>document.getElementById('sub').textContent.includes('Too tall'));
  await sync(p);
  await p.goto(origin+'/el/door-clearance/');
  assert.equal(await p.locator('html').getAttribute('lang'),'el');
  assert.equal(await p.locator('h1').count(),1);
  await p.locator('a.open').click();
  await p.locator('#wa-limit').waitFor();
  assert.equal(await p.locator('html').getAttribute('lang'),'el');
  assert.match(await sync(p),/[Α-ω]/);
  console.log('PASS offline reload, persisted cartons and localized guide to calculator');
}
async function desktop(){
  const p=await page(false);await launch(p);
  await p.locator('#b-lang').click();
  assert.equal(new URL(p.url()).pathname,'/el/');
  assert(!await p.locator('body').textContent().then(s=>s.includes('What fits in your room')));
  await sync(p);await p.locator('#b-lang').click();
  await room(p);await ready(p);
  const pack3d = await p.evaluate(() => new Promise(res => {
    const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data);
    navigator.serviceWorker.controller.postMessage({ pack: '3d' }, [ch.port2]);
  }));
  assert(pack3d.ok && pack3d.cached > 0, JSON.stringify(pack3d));
  await p.context().setOffline(true);
  const modes=await p.evaluate(async()=>{
    const v=await import('/js/views.js'),a=pithami.app;
    await v.show(a,'3d');
    const out=[v.now(),!!v.stage()];
    await v.show(a,'plan');
    return [...out,v.now()];
  });
  assert.deepEqual(modes,['3d',true,'plan']);await sync(p);
  console.log('PASS desktop language switch, editing and offline WebGL to plan');
  await reports(p);await p.context().close();
  const raw=await page(true,{javaScriptEnabled:false});
  await raw.goto(origin+'/en/door-clearance/');
  assert.match(await raw.locator('h1').innerText(),/door/);
  assert.match(await raw.locator('article').innerText(),/80 cm/);
  await raw.context().close();
  console.log('PASS no-script guide');
}

async function main(){
  await start();
  try{
    const timer=setTimeout(()=>{console.error('Browser suite timeout');process.exit(1)},210000);
    timer.unref();
    await photo();
    const p=await page(true);await launch(p);await room(p);
    console.log('PASS phone and carton editing');
    await desktop();
    await loadModels();
    await updates(p);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

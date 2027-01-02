/* Rehearse the real production-to-candidate transition on loopback.
   Production bytes must match the independent Cloudflare inventory before use. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
// --live: the release of 28 December, commit 08ae1d5, which version 10 follows.
const live=process.argv.includes('--live'), v9=live || process.argv.includes('--v9');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,'site',f),'utf8');
const candidate=read('sw.js').match(/const V = '([^']+)'/)[1];
const coreBlock=read('sw.js').match(/const CORE = \[([\s\S]*?)\];/);
const shellCount=coreBlock?(coreBlock[1].match(/'[^']+'/g)||[]).length:(read('sw.js').match(/: 'sha256-/g)||[]).length;
const bytes=new Map();
// Pin the old worker first. Its manifest authenticates the complete v9 offline shell.
const backup=live?'08ae1d5b1bf47a87d696d300cbc07b537a7e113c':v9?'a83fe45d78c2fa1642f2520bdf6eae01c57a496e':require('./production-ff9640a9.json').backup;
const fromBase=f=>process.env.PITHAMI_BASE ? fs.readFileSync(path.join(process.env.PITHAMI_BASE,f)) :
  execFileSync('git',['show',backup+':site/'+f],{cwd:root,maxBuffer:16000000});
function v9Inventory(){
  const worker=fromBase('sw.js');
  const hash=live?'ee181d35d347602d35a26dcb7f297c6f402ac30588fe0145e2190eabd9d0e265':'0ec1394b7551915f89b2cb2492e05ed868432148ae19d3df9f2b64aac29cadd1';
  assert.equal(crypto.createHash('sha256').update(worker).digest('hex'),hash);
  const sha256={'sw.js':hash};
  for(const [,f,d] of worker.toString().matchAll(/'([^']+)': 'sha256-([^']+)'/g)){
    sha256[f]=Buffer.from(d,'base64').toString('hex');
  }
  return live?{version:'pithami2-0c29d32b3f',offlineAssets:214,sha256}:{version:'pithami2-4e7cf68319',offlineAssets:206,sha256};
}
const source=v9?v9Inventory():require('./production-ff9640a9.json');
for(const [f,digest] of Object.entries(source.sha256)){
  const body=fromBase(f);
  assert.equal(crypto.createHash('sha256').update(body).digest('hex'),digest,f);
  bytes.set('/'+f.replace(/(^|\/)index\.html$/,'$1'),body);
}
assert.equal(bytes.size,live?215:v9?207:197);
const types={js:'text/javascript',css:'text/css',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg'};
async function test(){
  const {serve,headersFor}=await import('./serve.mjs');
  const errors=[], downloads=[];
  let old=true,b;
  const server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://localhost').pathname;
    if(u.startsWith('/see/')) downloads.push(u);
    if(!old) return serve(req,res);
    const data=bytes.get(u);
    if(!data)return res.writeHead(404).end();
    res.writeHead(200,{...headersFor(u),'Content-Type':u.endsWith('/')?'text/html; charset=utf-8':types[u.split('.').pop()]||'application/octet-stream'});
    res.end(req.method==='HEAD'?undefined:data);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']});
    const origin='http://127.0.0.1:'+server.address().port;
    const c=await b.newContext({locale:'en-GB',isMobile:true,hasTouch:true,viewport:{width:375,height:812}});
    const p=await c.newPage();
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(origin+'/');
    await p.waitForFunction(()=>window.pithami?.app && !!navigator.serviceWorker.controller);
    assert.equal(await p.locator('meta[name=version]').getAttribute('content'),source.version);
    const oldRoom=await p.evaluate(async()=>{
      const a=pithami.app,{make}=await import('/js/fit.js'),r=a.S.room;
      const {flush}=await import('/js/store.js'),{road}=await import('/js/screens/way.js');
      r.name='Δωμάτιο upgrade';r.h=220;
      r.guess.size=false;r.guess.door=false;r.guess.height=false;
      Object.assign(r.openings[0],{w:80,h:150});
      const w=make('wardrobe',{w:110,d:50,h:240,x:200,y:130});
      r.items=[w];a.S.sel=w.id;
      const linked=road().list[0]; a.changed();flush();
      return {id:r.id,door:[linked.w,linked.h],item:w.id};
    });
    assert.deepEqual(oldRoom.door,[80,v9?150:200],'unexpected baseline opening');
    assert.equal(await p.evaluate(async v=>(await (await caches.open(v)).keys()).length,source.version),source.offlineAssets+(v9?0:1));
    console.log('PASS',bytes.size,'baseline files, production cache and linked door');
    old=false;
    await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()});
    const button=p.locator('#toast button').first();
    await button.waitFor();
    await Promise.all([p.waitForEvent('load'),button.click()]);
    await p.waitForFunction(v=>window.pithami?.ready && document.querySelector('meta[name=version]').content===v,candidate);
    const validate=async page=>{
      const actual=await page.evaluate(async key=>{
        const {road}=await import('/js/screens/way.js'),a=pithami.app,r=a.S.room;
        const linked=road().list.find(q=>q.room===r.openings[0].id);
        a.S.sel=r.items[0].id;a.go('answer');
        return [r.id,r.name,r.h,r.items[0].id,r.items[0].h,linked.w,linked.h,
          (await caches.keys()).filter(q=>q.startsWith('pithami2-')),
          (await (await caches.open(key)).keys()).length];
      },candidate);
      const cachedCount=actual.pop();
      assert.deepEqual(actual,[oldRoom.id,'Δωμάτιο upgrade',220,oldRoom.item,240,80,150,[candidate]]);
      assert(cachedCount>=shellCount,'atomic core shell cached: '+cachedCount+' >= '+shellCount);
      await page.waitForFunction(()=>document.querySelector('#sub').textContent.includes('Too tall by 20 cm'));
      assert.match(await page.locator('#live').textContent(),/Too tall by 20 cm/);
      assert.equal(await page.locator('#start').count(),0);
    };
    await validate(p);
    console.log('PASS production update prompt, room identity, repaired 80 × 150 opening and 240 > 220 verdict');
    await p.close();
    await c.setOffline(true);
    const q=await c.newPage();
    q.on('pageerror',e=>errors.push(e.message));
    await q.goto(origin+'/en/');
    await q.waitForFunction(()=>window.pithami?.ready);
    await validate(q);
    assert.deepEqual(downloads,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS fresh offline tab after upgrade, retained data and no model downloads');
  } finally {await b?.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});

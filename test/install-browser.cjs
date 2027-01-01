/* Pithami as an app of its own, on every kind of phone and computer, and the piece of furniture that a photo missed.
   Chrome itself is asked whether it would install the page; that an icon really appears on a phone cannot be checked here. */
const assert=require('node:assert/strict'), http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const SITE=path.join(__dirname,'../site');
const UA={
  ios:['Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',5],
  'ios ipad':['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',5],
  'ios chrome':['Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1',5],
  'inside instagram':['Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 390.0',5],
  'inside android':['Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36',5],
  'phone firefox':['Mozilla/5.0 (Android 15; Mobile; rv:143.0) Gecko/143.0 Firefox/143.0',5],
  mac:['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',0],
  'fox windows':['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:143.0) Gecko/20100101 Firefox/143.0',0],
  chrome:['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',0]
};
/* width and height from the file itself */
const sizeOf=f=>{const b=fs.readFileSync(path.join(SITE,f)); if(b[0]===0x89) return b.readUInt32BE(16)+'x'+b.readUInt32BE(20);
  for(let i=2;i<b.length;){ const m=b[i+1], n=b.readUInt16BE(i+2); if(m>=0xc0&&m<=0xc3) return b.readUInt16BE(i+7)+'x'+b.readUInt16BE(i+5); i+=n+2; } };

async function run(){
  const {serve}=await import('./serve.mjs'), server=http.createServer(serve); await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:process.env.NO_SANDBOX?['--no-sandbox']:[]}), url='http://127.0.0.1:'+server.address().port, errors=[];
  const open=async(o,to='/en/',before)=>{const {w=390,h=780,...rest}=o, c=await b.newContext({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<700,locale:'en-US',serviceWorkers:'block',...rest}), p=await c.newPage(); p.setDefaultTimeout(10000); p.on('pageerror',e=>errors.push(e.message)); if(before) await p.addInitScript(before); await p.goto(url+to); await p.waitForFunction(()=>window.pithami?.ready); return {c,p};};
  const offer=()=>{window.asked=0; const e=new Event('beforeinstallprompt',{cancelable:true}); e.prompt=async()=>{window.asked++;}; window.dispatchEvent(e); window.held=e.defaultPrevented;};
  try {
    /* what the manifest promises is there, in the size it says */
    const m=JSON.parse(fs.readFileSync(path.join(SITE,'app.webmanifest'),'utf8'));
    for(const i of [...m.icons,...m.screenshots]) if(i.sizes!=='any') assert.equal(sizeOf(i.src),i.sizes,i.src);
    assert(m.screenshots.some(s=>s.form_factor==='narrow')&&m.screenshots.some(s=>s.form_factor==='wide'));

    await Promise.all([
      (async()=>{ /* Chrome's own judgement */
        const {c,p}=await open({serviceWorkers:'allow'}), s=await c.newCDPSession(p);
        const man=await s.send('Page.getAppManifest'); assert.deepEqual(man.errors,[]);
        const {installabilityErrors:E}=await s.send('Page.getInstallabilityErrors'); assert.deepEqual(E.filter(e=>e.errorId!=='in-incognito'),[],'Chrome would not install it'); await c.close();
      })(),
      (async()=>{ const {c,p}=await open({}); for(const [name,[ua,touch]] of Object.entries(UA)) assert.equal(await p.evaluate(async([ua,n])=>(await import('/js/install.js')).kind(ua,n),[ua,touch]),name.split(' ')[0],name); await c.close(); })(),
      (async()=>{ /* an Android phone: the offer came before the app was there; one tap and the phone asks */
        const {c,p}=await open({},'/en/',`(${offer})`.replace(/^/,'addEventListener("DOMContentLoaded",')+')'); assert(await p.evaluate(()=>window.held),'nothing pops up by itself');
        const box=await p.locator('#b-put').boundingBox(); assert(box.height>=44); await p.locator('#b-put').tap(); await p.waitForFunction(()=>window.asked===1); assert.equal(await p.locator('.in-box').count(),0);
        await p.locator('#b-put').tap(); await p.locator('.in-steps').waitFor(); /* refused once: the way through the menu stays */ assert.match(await p.locator('.in-steps').innerText(),/menu/);
        await p.evaluate(()=>dispatchEvent(new Event('appinstalled'))); await p.waitForFunction(()=>!document.querySelector('#sheet.on')&&/Installed/.test(document.querySelector('#toast').textContent)); await c.close();
      })(),
      (async()=>{ /* an iPhone, by the link that installs, in Greek and on the narrowest screen */
        for(const w of [320,390]) { const {c,p}=await open({w,h:568,userAgent:UA.ios[0],locale:'el-GR'},'/el/#install'); await p.locator('.in-steps li').nth(2).waitFor(); assert.match(await p.locator('.in-steps').innerText(),/Κοινοποίηση[^]*οθόνη Αφετηρίας[^]*Προσθήκη/); assert.equal(await p.evaluate(()=>location.hash),''); assert.equal(await p.locator('.in-far').count(),0); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)); await c.close(); }
      })(),
      (async()=>{ /* a computer: the button, and the code for the phone beside it */
        const {c,p}=await open({w:1280,h:800}); await p.locator('#b-put').click(); await p.locator('.in-steps').waitFor(); await p.evaluate(offer); await p.locator('.in-box .b.main').waitFor(); assert.equal(await p.locator('.in-steps').count(),0);
        const dark=await p.locator('.in-far canvas').evaluate(v=>{const d=v.getContext('2d').getImageData(0,0,v.width,v.height).data; let n=0; for(let i=0;i<d.length;i+=4) n+=d[i]<90; return n/(d.length/4);}); assert(dark>.2&&dark<.6,'the code is drawn');
        await p.locator('.in-box .b.main').click(); await p.waitForFunction(()=>window.asked===1); await c.close();
      })(),
      (async()=>{ /* inside the installed app nothing speaks of installing */
        const {c,p}=await open({}), s=await c.newCDPSession(p); await s.send('Emulation.setEmulatedMedia',{features:[{name:'display-mode',value:'standalone'}]});
        if(await p.evaluate(()=>matchMedia('(display-mode: standalone)').matches)) assert(await p.locator('#b-put').isHidden()); else console.log('  (this Chrome cannot pretend to be the installed app: only the rule in the style sheet was read)');
        assert.match(fs.readFileSync(path.join(SITE,'quick-fit.css'),'utf8'),/display-mode: standalone\) \{ #b-put, \.b-put \{ display: none/); await c.close();
      })(),
      (async()=>{ /* a chair that the photo missed: as large as the others, in the widest gap at the table, looking at it */
        const {c,p}=await open({},'/el/');
        const r=await p.evaluate(async()=>{
          const {openSee}=await import('/js/see.js'), {persp,mul}=await import('/js/three/base.js'), {make}=await import('/js/catalog.js'), {blocked}=await import('/js/fit.js'), {words,t}=await import('/js/words.js');
          const poly=[[0,0],[420,0],[420,420],[0,420]], e=[210,170,400], a=.45, u=[0,Math.cos(a),-Math.sin(a)], k=[0,Math.sin(a),Math.cos(a)], dot=v=>-(v[0]*e[0]+v[1]*e[1]+v[2]*e[2]);
          const V=new Float32Array([1,u[0],k[0],0,0,u[1],k[1],0,0,u[2],k[2],0,-e[0],dot(u),dot(k),1]), out={};
          for(const kind of ['round','dining']) {
            const photo=document.createElement('canvas'); photo.width=800; photo.height=600; photo.getContext('2d').fillRect(0,0,800,600);
            const T={...make(kind),id:'t',x:210,y:190,r:0,...(kind==='round'?{w:120,d:120}:{w:160,d:90})}, far=kind==='round'?[86,86]:[0,71], L=[T];
            const at=kind==='round'?[0,1,2,3,4,6,7].map(i=>[210+Math.cos(i*Math.PI/4)*86,190+Math.sin(i*Math.PI/4)*86]):[[170,119],[250,119],[170,261]];
            at.forEach(([x,y],i)=>L.push({...make('chair'),id:'c'+i,x,y,r:0,w:43,d:46,h:93}));
            const box=document.createElement('div'); document.body.append(box); let items=L; const v=openSee(box,{how:'photo',type:'dining',poly,h:270,openings:[],items:L,sides:[],cam:{M:mul(persp(1.3,4/3,10,3000),V),eye:e,img:[800,600]},photo},t,{look:false,onChange:q=>{items=q;}});
            box.querySelector('[data-do=add]').click(); box.querySelector('.tile[data-kind=chair]').click(); const n=items[items.length-1]; v.stop(); box.remove();
            const g=n.r*Math.PI/180, look=[-Math.sin(g),Math.cos(g)], to=[210-n.x,190-n.y], len=Math.hypot(...to); out[kind]={count:items.length-L.length,size:[n.w,n.d,n.h],x:n.x,y:n.y,looks:(look[0]*to[0]+look[1]*to[1])/len,hits:blocked({poly,h:270,openings:[],items},n).length};
          } return out; });
        for(const k of ['round','dining']) { assert.equal(r[k].count,1); assert.deepEqual(r[k].size,[43,46,93],k); assert.equal(r[k].hits,0,k+' runs into something'); }
        assert(Math.hypot(r.round.x-(210-Math.SQRT1_2*86),r.round.y-(190-Math.SQRT1_2*86))<22,'the free place at the round table: '+JSON.stringify(r.round)); assert(r.round.looks>.97,JSON.stringify(r.round));
        console.log('  chair placed',JSON.stringify(r)); await c.close();
      })()
    ]);
    assert.deepEqual(errors,[]); console.log('install: Chrome accepts it, every browser has its own way, one tap where the phone can ask; a missed chair finds its place');
  } finally { await b.close(); server.close(); }
}
run().catch(e=>{console.error(e);process.exit(1);});

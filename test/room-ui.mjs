/* Run against test/serve.mjs or wrangler pages dev (PITHAMI=URL). Empty disposable profile. */
import assert from 'node:assert/strict';
import { phone,wait } from './phone.mjs';
for (const [w,h,lang] of [[390,844,'el'],[1366,820,'en']]) {
  const p=await phone({w,h,dpr:1,lang,calm:true,touch:w<800});
  const visible=s=>p.js('return !!document.querySelector('+JSON.stringify(s)+')?.getClientRects().length');
  const until=async s=>assert(await p.until(()=>visible(s),12000),s+' missing');
  const tap=async s=>{await until(s);if(w<800) await p.hit(s);else await p.js('document.querySelector('+JSON.stringify(s)+').click()');await wait(250);};
  const field=async (id,value)=>p.js(`const e=document.getElementById('${id}');e.focus();e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.blur()`);
  const near=(a,b,t=.01)=>assert(Math.abs(a-b)<t,a+' vs '+b);
  try{
    await p.visit();
    await tap('#b-snap');
    await until('#scr .foot .main');
    const size=await p.find('#scr .foot .main');
    assert(size.ok && size.w>=114,JSON.stringify(size));
    await p.js(`const c=document.createElement('canvas');c.width=640;c.height=480;
      const b=await new Promise(r=>c.toBlob(r));
      pithami.app.photoIn(new File([b],'blank.png',{type:'image/png'}))`);
    await until('#toast.on');
    assert.match(await p.js("return document.querySelector('#toast').innerText"),/επιφάνειες|surfaces/);
    const points=await p.js(`
      const {camera}=await import('./js/snap-geo.js'), {pixel}=await import('./js/measure.js');
      const q=[Math.log(.62),0,-.18,0,Math.log(200/150),Math.log(200/150),Math.log(.8),Math.log(460/150)];
      const cam=camera(q,150,[200,460],1200,900);
      const points=[[120,0,200],[280,0,200],[280,0,80],[120,90,200]].map(v=>pixel(cam,...v));
      const photo=document.createElement('canvas');photo.width=1200;photo.height=900;
      const g=photo.getContext('2d'); g.fillStyle='#eeeeef';g.fillRect(0,0,1200,900);
      for(const [x,y] of points)g.fillRect(x-2,y-2,4,4);
      pithami.app.got({how:'photo',poly:[[0,0],[400,0],[400,500],[0,500]],cam,h:270,photo,looked:true,
        items:[{kind:'coffee',w:100,d:70,h:45,x:175,y:160,r:0,guess:true,c:'#998866'}],
        sides:[true,false,true,false].map(seen=>({err:25,own:9,seen}))});
      return points`);
    await until('#gt-review');await wait(700);
    await field('gt-l','-33');
    const draft=()=>p.js('return pithami.app.sc.facts().room');
    near((await draft()).poly[1][0],400);
    await tap('#gt-review');
    await tap('.sv-sheet .sb>.row .soft');await tap('.sv-form .row .main');
    await until('#sv-kind');await field('sv-x','200');await field('sv-y','320');
    await tap('#sv-apply');await until('.sv-row');
    assert.equal((await draft()).items.length,2);
    await tap('.sv-list .sv-line:last-child button.ic');
    assert.equal((await draft()).items.length,1);
    await tap('.sv-row');await until('#sv-kind');
    for (const kind of ['armchair','coffee']) {
      await p.js(`const q=document.querySelector('#sv-kind');q.value='${kind}';q.dispatchEvent(new Event('change'))`);
      assert.equal(await p.js("return document.querySelector('#sv-kind').value"),kind);
      assert.equal(await p.js("return document.querySelector('#sv-w').value"),'100');
    }
    await tap('#sv-trace');
    const coords=await p.js(`const cv=document.querySelector('.sv-view canvas');cv.scrollIntoView({block:'center'});
      const {width:W,height:H,left,top}=cv.getBoundingClientRect();
      const f=Math.min((W-8)/1200,(H-8)/900);
      return ${JSON.stringify(points)}.map(([x,y])=>[left+W/2+(x-600)*f,top+H/2+(y-450)*f])`);
    for(const [x,y] of coords){
      assert(y>0 && y<h && x>0 && x<w);
      if(w<800) await p.tap(x,y);
      else for(const type of ['mousePressed','mouseReleased']) await p.send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,x,y});
    }
    assert.equal(await p.js("return document.querySelector('#sv-points').disabled"),false,await p.js("return document.querySelector('.sv-view+.row+p').innerText"));
    await tap('#sv-points');
    const dimensions=await p.js("return [...document.querySelectorAll('.sv-grid input')].map(e=>+e.value.replace(',','.'))");
    [160,120,90,200,140].forEach((a,j)=>near(dimensions[j],a,w<800?1:4));
    await field('sv-x','4');await tap('#sv-apply');assert(await visible('#sv-apply'));
    await field('sv-x','200');await field('sv-w','160');await field('sv-d','120');await field('sv-h','90');
    await tap('.sv-known input');await tap('#sv-apply');await until('.sv-row');
    await p.close();await field('gt-l','4.80');await wait(300);
    let r=await draft();near(r.poly[1][0],480);near(r.items[0].w,160);near(r.items[0].x,240);near(r.poly[2][1],600);
    await field('gt-w','6.25');r=await draft();near(r.poly[2][1],625);near(r.items[0].x,240);
    await tap('#gt-keep');assert(await p.until(async()=>await p.screen()==='answer',12000));
    r=await p.room();assert.equal(r.items.length,1);near(r.items[0].w,160);assert(!r.items[0].guess);assert.equal(r.items[0].c,'#998866');
    await p.js("const a=pithami.app;a.S.sel=a.S.room.items[0].id;a.draw();(await import('./js/screens/answer.js')).details(a)");
    await tap('.menu.two button');await until('#sv-x');
    await field('sv-x','218,5');await field('sv-r','15');await tap('#sv-apply');
    r=await p.room();near(r.items[0].x,218.5);near(r.items[0].r,15);
    assert.deepEqual(p.errors,[]);console.log('PASS',w,lang,'blank photo, 4 points, boundary, exact size, hidden depth, save and position');
  }catch(e){console.log(await p.screen(),await p.word(),await p.js("return document.querySelector('#sheet').innerText"),p.errors);throw e;}
  finally{await p.end();}
}

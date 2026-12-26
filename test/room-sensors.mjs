/* Simulate a handset with camera denied. The app must remain usable for photos and typed measurements. */
import assert from 'node:assert/strict';
import { phone,wait } from './phone.mjs';
const p=await phone({w:360,h:740,lang:'el',dpr:1,calm:true,before:`
  window.cameraRequests=0;
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
    cameraRequests++;throw new DOMException('Denied in test','NotAllowedError');
  }}});
  Object.defineProperty(navigator,'xr',{configurable:true,value:null});
  Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true}});
  for (const kind of ['DeviceOrientationEvent','DeviceMotionEvent']) {
    Object.defineProperty(window,kind,{configurable:true,value:{requestPermission:async()=>'granted'}});
  }
  setInterval(()=>dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:0,beta:90,gamma:0})),45);
`});
try {
  await p.visit();
  await p.js("pithami.app.go('scan')");
  assert(await p.until(()=>p.js("return !!document.querySelector('#sc-height')")));
  await wait(350);
  const set=async v=>p.js(`const field=document.querySelector('#sc-height'); field.value='${v}';field.dispatchEvent(new Event('input',{bubbles:true}));`);
  await set('390');await p.hit('#scr .main');
  assert.equal(await p.js('return cameraRequests'),0);
  assert(await p.js("return !document.querySelector('#sc-height').validity.valid"));
  await set('152,5');await p.hit('#scr .main');
  assert(await p.until(async()=>/δεν επιτρέπεται/.test(await p.word()),10000),await p.word());
  assert.equal(await p.js('return cameraRequests'),1);
  assert(await p.js("return !document.querySelector('#app').inert && !document.querySelector('.x-root')"));
  await p.hit('Γράψε τα μέτρα');
  assert(await p.until(async()=>await p.screen()==='size'));
  assert.deepEqual(p.errors,[]);
  console.log('PASS invalid lens height, sensor input, denied camera, cleanup and manual fallback');
} catch(e) { console.log(await p.screen(),await p.word(),await p.js("return document.querySelector('#scr').innerText"),p.errors); throw e; }
finally {await p.end();}

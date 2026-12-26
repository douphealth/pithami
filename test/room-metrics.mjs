/* Deterministic reference geometry. No network, photos, sensors or ML weights required.
   All distances are centimetres. These assertions test geometry, not field accuracy. */
import assert from 'node:assert/strict';
import * as G from '../site/js/snap-geo.js';
import { pixel, footprint, rescaleRoom, rescaleCamera, fitsWalls, plausible, quality } from '../site/js/measure.js';
import { turn, outline } from '../site/js/scan-geo.js';
import { Eye, ARM } from '../site/js/scan.js';
import { readSize } from '../site/js/words.js';
const near = (a,b,t=.01) => assert(Math.abs(a-b) < t, a+' vs '+b);
for (const [s,n] of [['4,25',425],['4 μ. 25 εκ.',425],['4150 mm',415],['4m 5cm',405],['15',1500]]) near(readSize(s,true),n);
for (const s of ['-2','3.2.1','four','3 - 4','12,,8']) assert(Number.isNaN(readSize(s,true)),s);
assert.equal(quality(new Uint8ClampedArray(128*128*4).fill(127),128),'blank');
assert.equal(quality(new Uint8ClampedArray(64*64*4).map((_,k)=>k%64<32?55:172),64),'');
const q=[Math.log(.62),0,-.18,0,Math.log(200/150),Math.log(200/150),Math.log(.8),Math.log(460/150)];
const cam=G.camera(q,150,[200,460],1200,900);
const setup={q,hx:.5,hy:.375,lens:G.LENS(.62),rows:[],refs:[{kind:'phone',cm:145,err:14},{kind:'wall',id:'W',cm:400,own:true,err:1.5}],back:{g:40,gerr:12,a:40,aerr:12}};
const s=G.sizes(setup);
near(s.unit,150);near(s.W,400);near(s.D,500);near(s.H,270);assert(!s.far);
const draft=G.draft(setup,s,{width:1200,height:900});
assert.deepEqual(draft.known.walls,[0,2]);assert.equal(draft.sides[1].seen,false);assert.equal(draft.sides[1].err>0,true);
assert(G.sizes({...setup,refs:[setup.refs[1],{kind:'phone',cm:85,own:true,err:2}]}).far);
assert(!G.validSegment(q,[0,-.1],[.005,-.1]));
assert(G.validSegment(q,[-.1,-.28],[.1,-.28]));
const a4=G.sizes({...setup,refs:[{kind:'a4',p:[0,0],r:[.001,0],cm:29.7,err:1,own:true}]});
assert.equal(a4.rejected.length,1);
for(const angle of [0,15,30,45,90,120,165,180,210,270,330]) {
  const x=Math.cos(angle*Math.PI/180),z=Math.sin(angle*Math.PI/180);
  const pts=[[-80,40,0],[80,40,0],[80,-40,0],[-80,40,90]].map(([u,v,h])=>pixel(cam,200+x*u-z*v,h,155+z*u+x*v));
  const result=footprint(cam,pts);assert(result.item,angle+' '+result.error);
  const i=result.item;
  near(i.x,200);near(i.y,155);near(i.w,160);near(i.d,80);near(i.h,90);near(Math.cos((i.r-angle)*Math.PI/180),1);
  assert(!('h' in footprint(cam,pts.slice(0,3)).item));
}
const pts=[[120,0,160],[280,0,160],[280,0,80],[120,90,160]].map(a=>pixel(cam,...a));
assert.equal(footprint(cam,[pts[0],pts[0],pts[1]]).error,'short');
assert.equal(footprint(cam,[[10,1],pts[1],pts[2]]).error,'floor');
assert.equal(footprint(cam,[...pts.slice(0,3),[820,240]]).error,'vertical');
assert.equal(footprint(cam,[pts[0],pts[1],pixel(cam,120,0,80)]).error,'square');
const i={...footprint(cam,pts).item,kind:'coffee',guess:true};
const room={...draft,items:[i,{...i,guess:false}]};
assert(plausible(room));assert(!plausible({...room,h:NaN}));assert(fitsWalls(room,i));
assert(!fitsWalls(room,{...i,x:10}));assert(!fitsWalls(room,{...i,h:300}));
const scaled=rescaleRoom(room,1.2), camera=rescaleCamera(cam,1.2);
near(scaled.items[0].w,192);near(scaled.items[1].w,160);near(scaled.items[1].x,240);near(room.items[0].x,200);
pixel(camera,144,108,192).forEach((v,k)=>near(v,pts[3][k]));
console.log('PASS photo scale, units, blank frame, inconsistent references, 11 rotations, invalid rays, walls, recalibration');

// Build semantic images by intersecting each camera ray with a known 420 × 340 × 270 room.
// Ground truth is independent of the solver. No depth map is provided.
function sweep(height=150) {
  const frames=[], W=192,H=192,fx=.86,fy=.73;
  for(const pitch of [20,-25]) for(let j=0;j<12;j++) {
    const yaw=j*Math.PI/6,R=turn(yaw,pitch*Math.PI/180,0),lab=new Uint8Array(W*H);
    const ox=34*Math.sin(yaw),oy=34*Math.cos(yaw);
    for(let v=0;v<H;v++)for(let u=0;u<W;u++){
      const a=((u+.5)/W-.5)/fx,b=(.5-(v+.5)/H)/fy;
      const x=R[0]*a+R[1]*b+R[2],y=R[3]*a+R[4]*b+R[5],z=R[6]*a+R[7]*b+R[8];
      const tx=((x>0?210:-210)-ox)/x,ty=((y>0?170:-170)-oy)/y,tz=(z>0?270-height:-height)/z;
      lab[v*W+u]=tz<Math.min(tx,ty)?(z>0?5:3):0;
    }
    const p=Eye.hold.prototype.place.call({lensHeight:height},yaw);
    assert.deepEqual(p,[0,0,height]);frames.push({R,p,lab,W,H,fx,fy,yaw});
  }
  return frames;
}
const edges=poly=>poly.map(([x,y],j)=>Math.hypot(x-poly[(j+1)%poly.length][0],y-poly[(j+1)%poly.length][1])).sort((a,b)=>a-b);
for(const height of [150,132,165]){
  const F=sweep(height), r=outline(F,{arm:ARM});
  assert(r.ok,r.why);const lengths=edges(r.poly);
  console.log('Synthetic sweep, lens',height,'walls',lengths.map(x=>+x.toFixed(2)),'height',r.H.toFixed(2));
  assert.equal(lengths.length,4);lengths.forEach((v,k)=>near(v,k<2?340:420,6));near(r.H,270,5);
}
assert.equal(outline([]).ok,false);
console.log('PASS handheld origin, 3 lens heights, 72 synthetic views, no evidence');

import { toDraft } from '../site/js/aim-geo.js';
import { expected,intact } from '../site/js/model-integrity.js';
import { readFileSync,readdirSync } from 'node:fs';
const fit={P:[[0,0],[420,0],[420,340],[0,340]],len:[420,340,420,340],err:[9,10,9,10],own:[3,3,3,3],top:270,herr:10,hown:3,phi:0,square:[1,0,3,2]};
const measured=toDraft(fit,[],{known:{i:0,cm:425}});
near(measured.poly[1][0],425);assert.equal(measured.sides[0].err,0);
assert.equal(toDraft(fit,[],{known:{i:0,cm:480}}),null);
assert(toDraft(fit,[],{how:'ar'}).referenced);
const models=new URL('../site/see/',import.meta.url);
assert.deepEqual(readdirSync(models).map(v=>'see/'+v).sort(),Object.keys(expected).sort());
for(const name of Object.keys(expected)){
  const b=readFileSync(new URL('../site/'+name,import.meta.url));
  assert(await intact(name,b),name);
  b[Math.floor(b.length/2)]^=1;
  assert(!await intact(name,b),'corrupt model accepted '+name);
}
console.log('PASS phone wall references, AR, 8 original assets, 8 corrupt copies rejected');

import assert from 'node:assert/strict';
import { choices, readLength, preset, measure, place, asRoom } from '../site/js/quick-fit.js';
import { clean, pack, unpack } from '../site/js/share-code.js';

assert.equal(readLength('3,201','W','m'),320.1);
assert.equal(readLength('48','w','in'),121.9);
assert.equal(readLength('', 'H', 'cm'),null);
for (const s of ['', 'NaN', '0', '-1', 'Infinity', '1e3', '120cm', '1501', '20,25.9']) {
  assert(Number.isNaN(readLength(s,'W','cm')),s);
}
const p = preset(), state = changes => measure({...p,...changes});
assert.equal(state({}).state,'fits');
assert.equal(state({w:320}).state,'tight');
assert.equal(state({w:317.1}).state,'tight');
assert.equal(state({w:317}).state,'fits');
assert.equal(state({h:240,H:220}).state,'no');
assert.equal(state({h:240,H:220}).height,-20);
assert.equal(state({h:220,H:220}).state,'tight');
assert.equal(state({w:200,d:300}).rotate,true);
assert.equal(state({w:200,d:300,r:90}).state,'fits');
assert.equal(state({w:200,d:300,H:220,h:225}).rotate,false);
assert.equal(state({w:350,d:10,W:260,D:260}).diagonal,true);
assert.equal(state({w:400,d:10,W:260,D:260}).diagonal,false);
assert.equal(state({w:320.1}).state,'no');

let n=0;
for (const kind of choices) for (const r of [0,90,180,270]) {
  const x={...preset(kind),W:313.5,D:251.3,w:211.7,d:94.5,r,H:239.9,h:212.2,custom:true,entered:true};
  const m=measure(x);
  for (let i=-20;i<=400;i++) {
    const moved=place(x,i,400-i);
    for(const [center,side,total] of [[moved.x,m.w,x.W],[moved.y,m.d,x.D]]) {
      const start=center-side/2,free=total-side;
      assert(start>=-1e-8 && start<=free+1e-8);
      assert([0,free,free/2,5*Math.round(start/5)].some(stop=>Math.abs(start-stop)<1e-8));
    }
    n++;
  }
  const plan=asRoom(place(x)), saved=unpack('#r='+pack(plan));
  for (const room of [plan,clean(plan),saved]) {
    assert.equal(room.openings.length,0);
    assert.equal(room.items.length,1);
    const it=room.items[0];
    assert.deepEqual([room.h,it.h,it.w,it.d,it.r],[x.H,x.h,x.w,x.d,x.r]);
    assert(!room.guess.height && !room.guess.size && !it.guess);
  }
}
assert(asRoom(p).guess.height && asRoom(p).items[0].guess);
console.log('PASS units, clearance boundaries, rotation, diagonal,',n,'placements, planner and share round trips');

import assert from 'node:assert/strict';
import { choices, readLength, understand, otherReading, readDims, preset, measure, place, asRoom } from '../site/js/quick-fit.js';
import { clean, pack, unpack } from '../site/js/share-code.js';

assert.equal(readLength('3,201','W','m'),320.1);
assert.equal(readLength('48','w','in'),121.9);
assert.equal(readLength('', 'H', 'cm'),null);
for (const s of ['', 'NaN', '0', '-1', 'Infinity', '1e3', '120cm', '1501', '20,25.9']) {
  assert(Number.isNaN(readLength(s,'W','cm')),s);
}
// what people really type: metres in a box of centimetres and the other way round, with or without the unit
for (const [text, key, unit, cm] of [['4,20','W','cm',420],['420','W','m',420],['4.2 m','W','cm',420],['2180mm','w','cm',218],['86 in','w','cm',218.4],['218 εκ.','w','m',218],['2,05','h','cm',205],['88','w','cm',88],['15','W','m',1500],['0,9','w','m',90],['','H','cm',null],['5','h','cm',5],['5','h','m',500],['5 m','h','cm',500],['1,8','h','cm',1.8]])
  assert.equal(understand(text,key,unit),cm,text+' '+key+' '+unit);
for (const [text, key, unit] of [['0','W','cm'],['abc','W','cm'],['-4','W','m'],['','W','cm'],['50','W','cm'],['4 20','W','cm'],['1e3','W','cm']]) assert(Number.isNaN(understand(text,key,unit)),text);
assert.deepEqual(readDims('218 x 88 x 85 cm','cm'),[218,88,85]);
assert.deepEqual(readDims('2,18 × 0,88 × 0,85 μ.','cm'),[218,88,85]);
assert.deepEqual(readDims('2180x880 mm','cm'),[218,88]);
assert.deepEqual(readDims('2,18 x 0,88 x 1,8','cm'),[218,88,180]);
assert.deepEqual(readDims('120 x 60 x 5','cm'),[120,60,5]);
// the chosen unit holds; a height that is hardly meant is asked about, with both readings
assert.equal(otherReading('5','h','cm'),500); assert.equal(otherReading('2,1','h','cm'),210);
for (const [s,k,u] of [['5 cm','h','cm'],['5','h','m'],['5','W','cm'],['75','h','cm'],['','h','cm'],['x','h','cm']]) assert.equal(otherReading(s,k,u),null,s+k+u);
for (const s of ['218','a x b','218 x','1 x 2 x 3 x 4','']) assert.equal(readDims(s,'cm'),null,s);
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

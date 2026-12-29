import { pass, SIZES } from './path.js';
import { wayM, certain, RANK } from './sure.js';

export function linkDoor(o, room) {
  o.set ||= {};
  const door = room.openings.find(d => d.id === o.room && ['door','opening'].includes(d.kind));
  if (!door) { delete o.room; return; }
  for (const k of ['w','h']) if (!o.set[k]) o[k] = door[k];
}
export const isEntered = (o,room) => Object.keys(SIZES[o.kind]).every(k =>
  o.set?.[k] || (o.room && !room.guess?.door && room.openings.some(q => q.id === o.room && q[k] === o[k] && q.confirmed)));
const ranks = RANK;
/* what each length of an obstacle leaves in doubt, and the check that takes it into account */
export const doubts = (o,room) => Object.fromEntries(Object.keys(SIZES[o.kind]).map(k => [k,wayM(o,k,room)]));
export const sure = (test,room,box) => (o,s,air) => certain(test,o,s,air,doubts(o.of || o,room),typeof box === 'function' ? box(s) : box);
export const worse = (a,b) => !b || ranks[a.state] > ranks[b.state] || a.state === b.state && a.air < b.air;
export const validBox = s => Array.isArray(s) && s.length === 3 && s.every(v => Number.isFinite(v) && v >= 1 && v <= 2000);
export const cartonKey = it => it.id || (it.own ? 'own' : 'example');
export function shipment(list, dimensions, air, test = pass) {
  if (!dimensions.length || !dimensions.every(validBox) || !Number.isFinite(air) || air < 0) throw new RangeError('Invalid shipping dimensions');
  // Keep the witness (carton, obstacle, pose) together. No synthetic composite box.
  const all = [], loads = [];
  let at = -1;
  for (const [box,s] of dimensions.entries()) {
    let worst = null;
    const checks = list.map((o,i) => {
      const result = {...test(o,s,air),box,s};
      if (worse(result,all[i])) all[i] = result;
      if (worse(result,worst)) worst = result;
      return result;
    });
    loads.push({s,checks,state:worst?.state || 'none',at:checks.indexOf(worst)});
  }
  all.forEach((v,i) => { if (worse(v,all[at])) at = i; });
  return {list,air,all,at,loads,state:all[at]?.state || 'none',s:all[at]?.s || dimensions[0],continuous:false};
}

import { pass, SIZES } from './path.js';
import { wayM, certain, RANK } from './sure.js';

export const OPENING_KINDS = new Set(['door', 'low', 'lift']);
export const TURN_KINDS = new Set(['side', 'corner', 'stairs', 'turn']);

export function linkDoor(o, room) {
  o.set ||= {};
  const doors = room.openings.filter(d => ['door','opening'].includes(d.kind)), door = doors.find(d => d.id === o.room) || doors[0];
  if (!door) return; // taken out, and perhaps back in a moment
  o.room = door.id; // the guessed door was replaced by the real one: that is the door of this way now
  for (const k of ['w','h']) if (!o.set[k]) o[k] = door[k];
}
/* Explicit distinction between linked room door and independent route overrides. */
export function routeOverrides(o, room) {
  if (!o || !o.room || !room) return { linked: false, door: null, overrides: [] };
  const door = (room.openings || []).find(d => d.id === o.room && ['door', 'opening'].includes(d.kind)) || null;
  if (!door) return { linked: false, door: null, overrides: [] };
  const overrides = ['w', 'h'].filter(k => !!o.set?.[k] && Math.abs((o[k] ?? 0) - (door[k] ?? 0)) > 0.05);
  return { linked: true, door, overrides };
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

function groupState(list, all, kinds) {
  let worst = 'none';
  for (let i = 0; i < list.length; i++) {
    if (!kinds.has(list[i].kind) || !all[i]) continue;
    const s = all[i].state;
    if (worst === 'none' || ranks[s] > ranks[worst]) worst = s;
  }
  return worst;
}

export function breakdown(way, roomState = 'none', room = null) {
  const list = way?.list || [], all = way?.all || [];
  const openings = groupState(list, all, OPENING_KINDS);
  const turns = groupState(list, all, TURN_KINDS);
  const continuousRoute = !list.length || way.at < 0 ? 'none' : way.state === 'no' ? 'no' : way.continuous ? 'fits' : 'unsure';
  const overrides = room ? list.map((o, i) => ({ index: i, ...routeOverrides(o.of || o, room) })).filter(x => x.overrides.length) : [];
  return {
    roomFit: roomState,
    openings,
    turns,
    continuousRoute,
    basis: way?.packed ? 'cartons' : 'assembled',
    dimensions: (way?.loads || []).map(l => l.s),
    overrides
  };
}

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
  const out = {list,air,all,at,loads,state:all[at]?.state || 'none',s:all[at]?.s || dimensions[0],continuous:false};
  out.parts = breakdown(out);
  return out;
}

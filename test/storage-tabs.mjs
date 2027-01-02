/* What happens to a room when two tabs disagree, or when nothing can be saved. No browser needed: node storage-tabs.mjs
   Every tab is its own copy of store.js over one shared storage. */
import assert from 'node:assert/strict';
import { firstRoom, setSize } from '../site/js/fit.js';

const shared = new Map(), session = new Map(), urls = []; let full = false;
const box = (m, limited) => ({ getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { if (limited && full) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: k => m.delete(k) });
globalThis.localStorage = box(shared, true); globalThis.sessionStorage = box(session);
globalThis.location = { search: '', pathname: '/en/', hash: '' };
globalThis.history = { state: null, replaceState(s, _, u) { this.state = s; if (u) urls.push(u); } };
const room = (id, w) => { const r = setSize(firstRoom(), w, 300); r.id = id; r.name = id; r.guess.size = false; return r; };
const disk = () => JSON.parse(shared.get('pithami.2')), ids = () => disk().rooms.map(r => r.id);
const seed = L => shared.set('pithami.2', JSON.stringify({ v: 2, lang: 'en', now: L[0].id, screen: 'answer', meta: {}, rooms: L }));
let n = 0; const tab = async () => { const m = await import('../site/js/store.js?own=' + n++); m.load(); return m; };
const forgetMark = () => { const d = disk(); d.gone = {}; shared.set('pithami.2', JSON.stringify(d)); }; // the mark of a deletion is kept for a week only

for (const late of [false, true]) {
  seed([room('A', 300), room('B', 400)]); const a = await tab(), b = await tab(), said = []; b.onSync(e => said.push(e));
  const undo = a.removeRoom('A'); if (late) forgetMark();
  b.S.room.h = 299; b.save();
  assert.deepEqual(ids(), ['B'], 'a deleted room stays deleted when an older tab saves'); assert.equal(b.S.room.id, 'B');
  assert.deepEqual(said.filter(e => e.type === 'lost').map(e => e.name), ['A'], 'the person is told');
  b.save(); a.syncNow(); a.S.room.h = 281; a.save(); assert.deepEqual(ids(), ['B'], 'also after both tabs saved again');
  const k = b.keepLost('A'); assert.notEqual(k.id, 'A'); assert.equal(disk().rooms.find(r => r.id === k.id).h, 299, 'the changes come back as a room of their own'); assert.equal(ids().length, 2);
  a.syncNow(); undo(); assert(ids().includes('A'), 'the tab that deleted it may undo'); b.syncNow(); assert(b.S.rooms.some(r => r.id === 'A'));
}
{ seed([room('A', 300), room('B', 400)]); const a = await tab(), b = await tab(); a.removeRoom('A'); forgetMark(); b.S.room = b.S.rooms[1]; b.S.room.h = 250; b.save(); assert.deepEqual(ids(), ['B'], 'an unchanged copy of a deleted room is not written back with another one'); assert.equal(disk().rooms[0].h, 250); }
{ seed([room('A', 300), room('B', 400)]); const a = await tab(), b = await tab(), said = []; b.onSync(e => said.push(e.type)); b.S.room.h = 244; a.removeRoom('A'); b.syncNow(); assert(said.includes('lost'), 'changes not yet saved when the other tab deletes: offered too'); assert.equal(b.keepLost('A').h, 244); }
{
  seed([room('A', 300)]); const a = await tab(), said = []; a.onSync(e => said.push(e.type)); full = true; a.S.room.h = 222; a.save(); a.save(); full = false;
  assert.deepEqual(said, ['full'], 'said once'); assert(!urls.some(u => u.includes('#r=')), 'the room never goes into the address by itself');
  const again = await tab(); assert.deepEqual([again.S.rooms.length, again.S.room.h], [1, 222], 'a reload of the same tab still has it, once');
  again.save(); assert.equal(disk().rooms[0].h, 222); assert(!session.has('pithami.aside'), 'nothing is left over after it was saved');
}
{
  const keep = globalThis.localStorage, none = () => { throw new Error('SecurityError'); }; globalThis.localStorage = globalThis.sessionStorage = { getItem: none, setItem: none, removeItem: none };
  const a = await tab(); a.S.room.h = 231; a.save(); assert.equal((await tab()).S.room.h, 231, 'a browser that keeps nothing at all'); assert(!urls.some(u => u.includes('#r='))); globalThis.localStorage = keep;
}
console.log('PASS deleted rooms stay deleted, changes are offered as a copy, a full storage leaves the address alone');

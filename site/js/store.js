/* The person's rooms. Kept on this phone only, after every change; undo survives closing the page too.
   If the browser refuses to keep anything, the room waits in this tab alone (never in the address, which people copy), so a reload still brings it back.
   Per-room revisions, dirty-room/field transactional merges, cross-tab synchronization (storage + BroadcastChannel),
   and visible conflict preservation ensure concurrent tabs never silently overwrite each other. */
import { firstRoom, make } from './fit.js';
import { clean, pack, unpack } from './share-code.js';
import { setLang, lang, t, thing } from './words.js';

const KEY = 'pithami.2', PAST = 'pithami.2.back', OLD = 'pithami.1';
const ROOM_FIELDS = ['name', 'type', 'poly', 'h', 'guess', 'openings', 'items', 'fixed', 'style', 'floor', 'look', 'sure', 'home', 'place'];
const TAB_ID = 't' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

export const S = { rooms: [], meta: {}, room: null, sel: null, screen: 'size', back: [], fwd: [], kept: true, full: false, first: true, gone: [], conflicts: [], lost: [] };

const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const stable = v => JSON.stringify(v === undefined ? null : v);
const read = k => { try { return typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(k)) : null; } catch { return null; } };
const canKeep = () => { try { if (typeof localStorage === 'undefined') return false; localStorage.setItem('pithami.t', '1'); localStorage.removeItem('pithami.t'); return true; } catch { return false; } };
export const meta = (id = S.room.id) => S.meta[id] || (S.meta[id] = {});

const BASE_ROOMS = new Map();
const BASE_META = new Map();
const BASE_REVS = new Map();
let BASE_TOP = null;
/* rooms that this tab itself brings back after they were deleted: undo, or a floor plan that is saved again */
const REVIVED = new Set();
export const revive = id => { REVIVED.add(id); S.gone = S.gone.filter(q => q !== id); };
const listeners = new Set();
let channel = null;

function notify(ev) { for (const fn of listeners) try { fn(ev); } catch { } }
export function onSync(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function revisions() { return Object.fromEntries(BASE_REVS.entries()); }

function snapshotBase(revs = {}) {
  BASE_ROOMS.clear(); BASE_META.clear(); BASE_REVS.clear();
  for (const r of S.rooms) {
    BASE_ROOMS.set(r.id, JSON.stringify(r));
    const rev = revs[r.id] || S.meta[r.id]?.rev || 1;
    BASE_REVS.set(r.id, rev);
  }
  for (const [k, v] of Object.entries(S.meta)) BASE_META.set(k, JSON.stringify(v));
  BASE_TOP = { lang: lang(), now: S.room ? S.room.id : null, screen: S.screen, sel: S.sel };
}

function mergeById(baseArr, localArr, remoteArr, fieldName, conflicts) {
  const toMap = a => new Map((Array.isArray(a) ? a : []).map(q => [q.id, q]));
  const bM = toMap(baseArr), lM = toMap(localArr), rM = toMap(remoteArr);
  const ids = []; const seen = new Set();
  for (const q of [...(remoteArr || []), ...(localArr || [])]) if (q && q.id && !seen.has(q.id)) { seen.add(q.id); ids.push(q.id); }
  const out = [];
  for (const id of ids) {
    const b = bM.get(id), l = lM.get(id), r = rM.get(id);
    const lCh = stable(l) !== stable(b), rCh = stable(r) !== stable(b);
    if (!lCh) { if (r) out.push(clone(r)); }
    else if (!rCh) { if (l) out.push(clone(l)); }
    else if (stable(l) === stable(r)) { if (l) out.push(clone(l)); }
    else { if (l) out.push(clone(l)); conflicts.push(`${fieldName}:${id}`); }
  }
  return out;
}

function mergeRoom3Way(baseObj, localObj, remoteObj) {
  const merged = clone(remoteObj), conflicts = [];
  for (const k of ROOM_FIELDS) {
    const b = baseObj[k], l = localObj[k], r = remoteObj[k];
    const lCh = stable(l) !== stable(b), rCh = stable(r) !== stable(b);
    if (!lCh) continue;
    if (!rCh) { if (l === undefined) delete merged[k]; else merged[k] = clone(l); continue; }
    if (stable(l) === stable(r)) continue;
    if (k === 'guess' && b && l && r) {
      const g = { ...r }; let gConflict = false;
      for (const gk of new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])) {
        const lb = l[gk] !== b[gk], rb = r[gk] !== b[gk];
        if (lb && !rb) { if (gk in l) g[gk] = l[gk]; else delete g[gk]; }
        else if (lb && rb && l[gk] !== r[gk]) { g[gk] = l[gk]; gConflict = true; }
      }
      merged.guess = g; if (gConflict) conflicts.push('guess');
    } else if (k === 'items' || k === 'openings' || k === 'fixed') {
      merged[k] = mergeById(b, l, r, k, conflicts);
    } else {
      if (l === undefined) delete merged[k]; else merged[k] = clone(l);
      conflicts.push(k);
    }
  }
  if (conflicts.includes('poly') && localObj.sure) merged.sure = clone(localObj.sure);
  const c = clean(merged) || clean(localObj) || clone(localObj);
  if (merged.home && merged.place) { c.home = merged.home; c.place = merged.place; }
  return { room: c, conflicts };
}

function mergeMetaObj(baseObj, localObj, remoteObj) {
  const b = baseObj && typeof baseObj === 'object' ? baseObj : {};
  const l = localObj && typeof localObj === 'object' ? localObj : {};
  const r = remoteObj && typeof remoteObj === 'object' ? remoteObj : {};
  const out = clone(r);
  for (const k of new Set([...Object.keys(b), ...Object.keys(l)])) {
    if (k === 'rev' || k === 't') continue;
    if (stable(l[k]) === stable(b[k])) continue;
    if (k === 'mine' && Array.isArray(l[k]) && Array.isArray(r[k])) {
      const seen = new Set(r[k].map(p => p && p.id));
      out[k] = [...r[k], ...l[k].filter(p => p && !seen.has(p.id))].slice(-20);
    } else if (k in l) out[k] = clone(l[k]);
    else delete out[k];
  }
  if (r.rev || l.rev) out.rev = Math.max(r.rev || 0, l.rev || 0);
  if (r.t || l.t) out.t = Math.max(r.t || 0, l.t || 0);
  return out;
}

function recordConflict(id, fields, mine, theirs, remoteRev) {
  const entry = { id, at: Date.now(), fields: [...fields], mine: clone(mine), theirs: clone(theirs), remoteRev };
  S.conflicts = [...S.conflicts.filter(c => c.id !== id), entry];
  return entry;
}

function syncConflictsFromMeta() {
  const found = [];
  for (const r of S.rooms) {
    const c = S.meta[r.id]?.conflict;
    if (c && c.theirs) found.push({ id: r.id, at: c.at || Date.now(), fields: c.fields || ['poly'], mine: clone(r), theirs: clone(c.theirs), remoteRev: c.remoteRev || 1 });
  }
  S.conflicts = found;
}

export function load() {
  S.kept = canKeep();
  const d = read(KEY), loc = typeof location !== 'undefined' ? location : { search: '', pathname: '/', hash: '' };
  const q = new URLSearchParams(loc.search), want = /^\/(el|en)\//.exec(loc.pathname)?.[1] || q.get('lang');
  const nav = typeof navigator !== 'undefined' ? ((navigator.languages && navigator.languages[0]) || navigator.language || '') : '';
  const old = d ? null : read(OLD);
  setLang(want === 'el' || want === 'en' ? want : d && d.lang || old && old.lang || (/^el\b/i.test(nav) ? 'el' : 'en'));
  S.rooms = (d && Array.isArray(d.rooms) ? d.rooms : old && Array.isArray(old.rooms) ? old.rooms : []).map(clean).filter(Boolean);
  S.meta = d && d.meta && typeof d.meta === 'object' ? clone(d.meta) : {};
  S.gone = [];
  const revs = d && d.revs && typeof d.revs === 'object' ? { ...d.revs } : {};
  const hash = loc.hash || '', code = /[#&]r=/.test(hash) ? unpack(hash) : null; let got = null, bad = false;
  if (/[#&]r=/.test(hash)) { if (!code) bad = true; else if (S.kept) { const same = S.rooms.find(r => pack(r) === pack(code)); if (same) got = same; else { code.id = freshId(); S.rooms.push(code); S.meta[code.id] = { real: true, got: 1, t: Date.now() }; got = code; } } else { S.rooms = [code]; got = code; } }
  if (S.kept && typeof history !== 'undefined' && (want || /[#&]r=/.test(hash))) { q.delete('lang'); const s = q.toString(); try { history.replaceState(history.state, '', loc.pathname + (s ? '?' + s : '')); } catch { } }
  /* what could not be saved before this tab was loaded again */
  const aside = code || bad ? null : takeAside(); let back = null;
  if (aside) { const i = S.rooms.findIndex(r => r.id === aside.id); if (i >= 0 && (revs[aside.id] || S.meta[aside.id]?.rev || 1) === aside.rev) { back = S.rooms[i] = Object.assign(aside.room, { id: aside.id, ...(S.rooms[i].home ? { home: S.rooms[i].home, place: S.rooms[i].place } : {}) }); } else if (i < 0 && !(d?.gone || {})[aside.id]) { back = Object.assign(aside.room, { id: aside.id }); S.rooms.push(back); } else { back = Object.assign(aside.room, { id: freshId() }); S.rooms.push(back); } }
  S.first = !S.rooms.length;
  S.room = got || back || S.rooms.find(r => d && r.id === d.now) || S.rooms.slice().sort((a, b) => (meta(b.id).t || 0) - (meta(a.id).t || 0))[0] || null;
  if (!S.room) { S.room = firstRoom(); S.rooms.push(S.room); }
  S.screen = got ? 'answer' : d && d.screen || (S.first ? 'size' : 'answer');
  S.sel = d && !got && d.sel && S.room.items.some(i => i.id === d.sel) ? d.sel : null;
  const p = read(PAST);
  if (p && p.id === S.room.id && Array.isArray(p.back)) { S.back = p.back; S.fwd = p.fwd || []; for (const [L, K] of [[S.back, p.kb], [S.fwd, p.kf]]) if (Array.isArray(K)) L.forEach((s, i) => { if (typeof K[i] === 'string') told.set(s, K[i]); }); }
  else { S.back = []; S.fwd = []; }
  snapshotBase(revs);
  if (back) { S.unsaved = true; BASE_ROOMS.set(back.id, JSON.stringify((d?.rooms || []).find(r => r.id === back.id) || null)); if (!(d?.rooms || []).some(r => r.id === back.id)) BASE_ROOMS.delete(back.id); }
  if (got && !revs[got.id]) BASE_ROOMS.delete(got.id); // ensure newly received shared room persists on next save
  if (S.first && S.room) BASE_ROOMS.delete(S.room.id);
  syncConflictsFromMeta();
  let again = false; try { if (typeof sessionStorage !== 'undefined') { again = sessionStorage.getItem('pithami.on') === '1'; sessionStorage.setItem('pithami.on', '1'); } else again = !S.kept; } catch { again = !S.kept; }
  return { got: got && S.kept ? got : null, mine: !!(typeof history !== 'undefined' && history.state && history.state.mine), bad, again, old: !!old && !!S.rooms.length };
}
const freshId = () => 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

/* Not saved: the room waits in this tab, in its session or, where that is refused too, in the record of this step of the history. Both outlive a reload and neither is seen or sent */
const ASIDE = 'pithami.aside', hist = o => { try { if (typeof history !== 'undefined' && typeof location !== 'undefined') history.replaceState({ ...history.state, aside: o }, '', location.pathname + location.search + location.hash); } catch { } };
function putAside(r) {
  const o = { id: r.id, rev: BASE_REVS.get(r.id) && BASE_ROOMS.has(r.id) ? BASE_REVS.get(r.id) : 0, code: pack(r) }; if (!o.code) return;
  try { sessionStorage.setItem(ASIDE, JSON.stringify(o)); } catch { hist(o); }
}
function takeAside() {
  let o = null; try { o = JSON.parse(sessionStorage.getItem(ASIDE)); } catch { } if (!o) try { o = history.state && history.state.aside; } catch { }
  if (!o || typeof o.id !== 'string' || typeof o.code !== 'string') return null; const room = unpack('#r=' + o.code); return room ? { id: o.id, rev: o.rev || 0, room } : null;
}
function dropAside() { try { sessionStorage.removeItem(ASIDE); } catch { } try { if (typeof history !== 'undefined' && history.state && history.state.aside) hist(undefined); } catch { } }

function broadcast(msg) { try { if (channel) channel.postMessage({ ...msg, from: TAB_ID }); } catch { } }

/* versions before this one put an unsaved room into the address: there it would come back as an old second room */
const offAddress = () => { try { if (/[#&]r=/.test(location.hash)) history.replaceState({ ...history.state, mine: undefined }, '', location.pathname + location.search); } catch { } };
/* this tab took the room from the shared store, and it is no longer there: somebody deleted it, however long ago */
const removed = (disk, id) => !!disk && Array.isArray(disk.rooms) && disk.rooms.length > 0 && BASE_ROOMS.has(id) && !disk.rooms.some(q => q && q.id === id);
/* Transactional read-merge-write: only locally modified rooms/fields are written; remote edits to other rooms are preserved. */
export function save(opts = {}) {
  const r = S.room; if (!r) return;
  if (!S.kept) { meta().t = Date.now(); putAside(r); return; }

  const dirtyRooms = new Set();
  for (const q of S.rooms) if (JSON.stringify(q) !== BASE_ROOMS.get(q.id)) dirtyRooms.add(q.id);
  const deleted = new Set(S.gone);
  const dirtyMeta = new Set();
  for (const k of new Set([...BASE_META.keys(), ...Object.keys(S.meta)])) {
    if (stable(S.meta[k]) !== BASE_META.get(k)) dirtyMeta.add(k);
  }
  const topChanged = !BASE_TOP || BASE_TOP.lang !== lang() || BASE_TOP.now !== r.id || BASE_TOP.screen !== S.screen || BASE_TOP.sel !== S.sel;

  // Never flush a stale whole-store snapshot when this tab has no local mutations.
  if (opts.flush && !dirtyRooms.size && !deleted.size && !dirtyMeta.size && !topChanged) return;

  try {
    const disk = read(KEY);
    const diskRooms = new Map(), diskRaw = new Map();
    if (disk && Array.isArray(disk.rooms)) {
      for (const q of disk.rooms) { const k = clean(q); if (k) { diskRooms.set(k.id, k); diskRaw.set(k.id, JSON.stringify(q)); } }
    }
    const diskMeta = disk && disk.meta && typeof disk.meta === 'object' ? disk.meta : {};
    const diskRevs = disk && disk.revs && typeof disk.revs === 'object' ? { ...disk.revs } : {};
    const diskGone = disk && disk.gone && typeof disk.gone === 'object' && !Array.isArray(disk.gone) ? { ...disk.gone } : {};
    const nowMs = Date.now();

    const mergedGone = { ...diskGone };
    for (const id of deleted) mergedGone[id] = nowMs;
    for (const id of REVIVED) delete mergedGone[id];
    /* deleted in another tab while this one still had it open: the deletion stands. What was changed here is offered as a new room, never written back by itself */
    const away = id => !REVIVED.has(id) && (!!mergedGone[id] || removed(disk, id));
    const lost = [...dirtyRooms].filter(id => !deleted.has(id) && away(id)), lostMeta = new Map(lost.map(id => [id, clone(S.meta[id])]));
    for (const id of lost) dirtyRooms.delete(id);
    if (lost.includes(r.id)) { S.back = []; S.fwd = []; } // an undo would write it back
    // Prune old tombstones (keep last 50 within 7 days)
    const goneEntries = Object.entries(mergedGone).filter(([, ts]) => nowMs - ts < 7 * 86400e3).sort((a, b) => b[1] - a[1]).slice(0, 50);
    const cleanGone = Object.fromEntries(goneEntries);

    const localById = new Map(S.rooms.map(q => [q.id, q]));
    const allIds = []; const seenId = new Set();
    for (const id of [...diskRooms.keys(), ...localById.keys()]) if (!seenId.has(id)) { seenId.add(id); allIds.push(id); }

    const mergedRooms = [], mergedRevs = {}, newConflicts = [];
    for (const id of allIds) {
      if (deleted.has(id)) continue;
      const diskR = diskRooms.get(id), localR = localById.get(id);
      if (!dirtyRooms.has(id) && (cleanGone[id] || away(id))) continue;
      if (!dirtyRooms.has(id)) {
        const unchangedOnDisk = localR && diskRaw.get(id) === BASE_ROOMS.get(id);
        const chosen = unchangedOnDisk || !diskR ? localR : clone(diskR);
        if (chosen) {
          mergedRooms.push(chosen);
          mergedRevs[id] = diskRevs[id] || BASE_REVS.get(id) || 1;
        }
        continue;
      }
      // Locally modified room
      const baseStr = BASE_ROOMS.get(id), rawStr = diskRaw.get(id), diskStr = diskR ? JSON.stringify(diskR) : null, localStr = JSON.stringify(localR);
      const baseCleanStr = baseStr ? JSON.stringify(clean(JSON.parse(baseStr))) : null;
      const remoteChanged = !!diskR && !!baseStr && rawStr !== baseStr && diskStr !== baseCleanStr && diskStr !== localStr && rawStr !== localStr;
      const nextRev = Math.max(diskRevs[id] || 0, BASE_REVS.get(id) || 0) + 1;
      if (!remoteChanged) {
        mergedRooms.push(localR);
        mergedRevs[id] = nextRev;
      } else {
        const baseObj = JSON.parse(baseStr);
        const res = mergeRoom3Way(baseObj, localR, diskR);
        mergedRooms.push(res.room);
        mergedRevs[id] = nextRev;
        if (res.conflicts.length) {
          const c = recordConflict(id, res.conflicts, localR, diskR, diskRevs[id] || 1);
          newConflicts.push(c);
        }
      }
    }

    if (!mergedRooms.length) {
      const f = firstRoom();
      mergedRooms.push(f);
      mergedRevs[f.id] = 1;
    }

    // Merge metadata per key, preserving live local object references when no remote edit occurred
    const mergedMeta = {};
    const validRoomIds = new Set(mergedRooms.map(q => q.id));
    for (const k of new Set([...Object.keys(diskMeta), ...Object.keys(S.meta)])) {
      if (k !== 'start' && !validRoomIds.has(k)) continue;
      const baseMetaStr = BASE_META.get(k);
      const diskMetaStr = diskMeta[k] !== undefined ? JSON.stringify(diskMeta[k]) : undefined;
      const remoteMetaChanged = diskMeta[k] !== undefined && diskMetaStr !== baseMetaStr;
      if (!remoteMetaChanged && S.meta[k]) mergedMeta[k] = S.meta[k];
      else mergedMeta[k] = mergeMetaObj(baseMetaStr ? JSON.parse(baseMetaStr) : {}, S.meta[k], diskMeta[k]);
    }
    for (const id of dirtyRooms) {
      mergedMeta[id] = mergedMeta[id] || {};
      mergedMeta[id].t = nowMs;
      mergedMeta[id].rev = mergedRevs[id];
    }
    for (const c of newConflicts) {
      mergedMeta[c.id] = mergedMeta[c.id] || {};
      mergedMeta[c.id].conflict = { at: c.at, fields: c.fields, theirs: c.theirs, remoteRev: c.remoteRev };
    }

    const activeId = validRoomIds.has(r.id) ? r.id : mergedRooms[0].id;
    const activeRoom = mergedRooms.find(q => q.id === activeId) || mergedRooms[0];
    const nextSel = S.sel && activeRoom.items.some(i => i.id === S.sel) ? S.sel : null;

    const payload = JSON.stringify({
      v: 2,
      lang: topChanged && (!BASE_TOP || BASE_TOP.lang !== lang()) ? lang() : (disk?.lang || lang()),
      now: topChanged && (!BASE_TOP || BASE_TOP.now !== r.id) ? activeId : (disk?.now && validRoomIds.has(disk.now) ? disk.now : activeId),
      screen: topChanged && (!BASE_TOP || BASE_TOP.screen !== S.screen) ? S.screen : (disk?.screen || S.screen),
      sel: topChanged && (!BASE_TOP || BASE_TOP.sel !== S.sel) ? nextSel : (disk?.sel ?? nextSel),
      meta: mergedMeta,
      rooms: mergedRooms,
      revs: mergedRevs,
      gone: cleanGone
    });

    try { localStorage.setItem(KEY, payload); } catch { localStorage.removeItem(PAST); localStorage.setItem(KEY, payload); }

    S.rooms = mergedRooms;
    S.room = activeRoom;
    for (const k of Object.keys(S.meta)) if (!(k in mergedMeta)) delete S.meta[k];
    for (const [k, v] of Object.entries(mergedMeta)) if (S.meta[k] !== v) S.meta[k] = v;
    S.sel = nextSel;
    S.gone = []; REVIVED.clear();
    if (S.full || S.unsaved) dropAside(); S.unsaved = false;
    if (typeof history !== 'undefined' && history.state && history.state.mine) offAddress();
    S.full = false;
    snapshotBase(mergedRevs);
    syncConflictsFromMeta();

    if (dirtyRooms.size || deleted.size || dirtyMeta.size) {
      broadcast({ type: 'sync', changed: [...dirtyRooms], deleted: [...deleted], revs: mergedRevs });
    }
    for (const c of newConflicts) notify({ type: 'conflict', id: c.id, conflict: c });
    for (const id of lost) setLost(localById.get(id), lostMeta.get(id));
  } catch {
    const news = !S.full; S.full = true;
    putAside(r); if (news) notify({ type: 'full' });
  }
}

/* the last rooms that were deleted elsewhere with changes of this tab in them: only in memory, until the person says what to do */
function setLost(room, about) { if (!room || S.lost.some(q => q.id === room.id)) return; const keep = clone(room); S.lost = [...S.lost, { id: room.id, name: nameOf(room), room: keep, meta: about }].slice(-3); notify({ type: 'lost', id: room.id, name: nameOf(room), activeChanged: true }); }
/* as a room of its own, next to the others; the deleted one stays deleted */
export function keepLost(id) {
  const q = S.lost.find(l => l.id === id); S.lost = S.lost.filter(l => l !== q); if (!q) return null;
  const r = clean({ ...q.room, id: freshId(), name: (q.name + ' (2)').slice(0, 40) }); if (!r) return null;
  S.rooms.push(r); S.meta[r.id] = { ...(q.meta || {}), rev: undefined, mine: 1, t: Date.now() }; openRoom(r.id); return r;
}

/* Pull remote updates from another tab cleanly without discarding local unsaved edits. */
export function syncNow() {
  if (!S.kept || !S.room) return false;
  const disk = read(KEY); if (!disk || !Array.isArray(disk.rooms)) return false;
  const diskRooms = new Map(), diskRaw = new Map();
  for (const q of disk.rooms) { const k = clean(q); if (k) { diskRooms.set(k.id, k); diskRaw.set(k.id, JSON.stringify(q)); } }
  const diskMeta = disk.meta && typeof disk.meta === 'object' ? disk.meta : {};
  const diskRevs = disk.revs && typeof disk.revs === 'object' ? disk.revs : {};
  const diskGone = disk.gone && typeof disk.gone === 'object' && !Array.isArray(disk.gone) ? disk.gone : {};

  let changed = false, activeChanged = false;
  const localById = new Map(S.rooms.map(q => [q.id, q]));
  const nextRooms = [], newConflicts = [], missed = [];

  for (const [id, diskR] of diskRooms.entries()) {
    const localR = localById.get(id), baseStr = BASE_ROOMS.get(id), rawStr = diskRaw.get(id), diskStr = JSON.stringify(diskR);
    if (!localR) {
      if (!S.gone.includes(id)) {
        nextRooms.push(clone(diskR));
        BASE_ROOMS.set(id, diskStr);
        BASE_REVS.set(id, diskRevs[id] || 1);
        changed = true;
      }
      continue;
    }
    const localDirty = JSON.stringify(localR) !== baseStr;
    const remoteChanged = rawStr !== baseStr && (!baseStr || diskStr !== JSON.stringify(clean(JSON.parse(baseStr))));
    if (!localDirty) {
      if (remoteChanged) {
        nextRooms.push(clone(diskR));
        BASE_ROOMS.set(id, diskStr);
        BASE_REVS.set(id, diskRevs[id] || 1);
        changed = true;
        if (S.room && S.room.id === id) activeChanged = true;
      } else {
        nextRooms.push(localR);
      }
    } else if (baseStr && remoteChanged && diskStr !== JSON.stringify(localR) && rawStr !== JSON.stringify(localR)) {
      const res = mergeRoom3Way(JSON.parse(baseStr), localR, diskR);
      nextRooms.push(res.room);
      BASE_ROOMS.set(id, diskStr);
      BASE_REVS.set(id, diskRevs[id] || 1);
      changed = true;
      if (S.room && S.room.id === id) activeChanged = true;
      if (res.conflicts.length) newConflicts.push(recordConflict(id, res.conflicts, localR, diskR, diskRevs[id] || 1));
    } else {
      nextRooms.push(localR);
    }
  }
  // Keep locally-created unsaved rooms not yet on disk
  for (const localR of S.rooms) {
    if (diskRooms.has(localR.id)) continue;
    if (REVIVED.has(localR.id) || !diskGone[localR.id] && !removed(disk, localR.id)) nextRooms.push(localR);
    else { changed = true; if (S.room && S.room.id === localR.id) activeChanged = true; if (JSON.stringify(localR) !== BASE_ROOMS.get(localR.id)) missed.push([localR, clone(S.meta[localR.id])]); }
  }
  if (!nextRooms.length) nextRooms.push(firstRoom());

  // Sync non-dirty metadata keys
  for (const [k, v] of Object.entries(diskMeta)) {
    if (stable(S.meta[k]) === BASE_META.get(k) && stable(v) !== BASE_META.get(k)) {
      S.meta[k] = clone(v);
      BASE_META.set(k, JSON.stringify(v));
      changed = true;
    }
  }
  for (const c of newConflicts) {
    S.meta[c.id] = S.meta[c.id] || {};
    S.meta[c.id].conflict = { at: c.at, fields: c.fields, theirs: c.theirs, remoteRev: c.remoteRev };
  }
  if (changed) {
    S.rooms = nextRooms;
    S.room = S.rooms.find(q => q.id === S.room.id) || S.rooms[0];
    if (S.sel && !S.room.items.some(i => i.id === S.sel)) S.sel = null;
    if (activeChanged) forget(); // undo would take back what the other tab did
    syncConflictsFromMeta();
    notify({ type: 'sync', activeChanged });
  }
  for (const c of newConflicts) notify({ type: 'conflict', id: c.id, conflict: c });
  for (const [r, about] of missed) { BASE_ROOMS.delete(r.id); setLost(r, about); }
  return changed;
}

export function resolveConflict(id, choice) {
  const c = S.conflicts.find(q => q.id === id) || (S.meta[id]?.conflict ? { id, theirs: S.meta[id].conflict.theirs } : null);
  if (!c) return false;
  if (choice === 'theirs' && c.theirs) {
    const r = clean({ ...c.theirs, id });
    if (r) {
      const i = S.rooms.findIndex(q => q.id === id);
      if (i >= 0) S.rooms[i] = r; else S.rooms.push(r);
      if (S.room && S.room.id === id) S.room = r;
    }
  } else if (choice === 'both' && c.theirs) {
    const copy = clean({ ...c.theirs, id: freshId(), name: ((c.theirs.name || nameOf(c.theirs)) + ' (2)').slice(0, 40) });
    if (copy) { S.rooms.push(copy); S.meta[copy.id] = { ...(S.meta[id] || {}), conflict: undefined, t: Date.now() }; delete S.meta[copy.id].conflict; }
  }
  if (S.meta[id]) delete S.meta[id].conflict;
  S.conflicts = S.conflicts.filter(q => q.id !== id);
  save();
  notify({ type: 'resolved', id, choice });
  return true;
}

let tick = 0, past = 0;
/* while a finger moves: at most five times a second, and always once at the end */
export function saveSoon() { if (tick) return; tick = setTimeout(() => { tick = 0; save(); }, 200); }
const savePast = () => { clearTimeout(past); past = 0; for (const k of told.keys()) if (!S.back.includes(k) && !S.fwd.includes(k)) told.delete(k); const b = S.back.slice(-30), f = S.fwd.slice(-30), k = L => L.map(s => told.get(s) || 0); if (S.kept && S.room) try { localStorage.setItem(PAST, JSON.stringify({ id: S.room.id, back: b, fwd: f, kb: k(b), kf: k(f) })); } catch { } };
export const flush = () => { const hadTick = !!tick; clearTimeout(tick); tick = 0; save({ flush: !hadTick }); if (past) savePast(); };

if (typeof addEventListener === 'function') {
  addEventListener('pagehide', flush);
  addEventListener('storage', e => { if (!e || e.key === KEY || e.key === null) syncNow(); });
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else if (document.visibilityState === 'visible') syncNow(); });
}
if (typeof window !== 'undefined' && typeof BroadcastChannel === 'function') {
  try {
    channel = new BroadcastChannel(KEY);
    if (channel.unref) channel.unref();
    channel.onmessage = e => { if (e.data && e.data.from !== TAB_ID) syncNow(); };
  } catch { channel = null; }
}

/* undo and redo: whole rooms, 60 steps */
const snap = () => JSON.stringify(S.room);
/* with each step goes what is said about it: which places the app chose (auto) and whether it stands so in truth (real). A yes of the person stays */
const told = new Map(), tell = s => { const m = meta(); told.set(s, JSON.stringify([m.auto || 0, m.real === undefined ? 0 : m.real])); return s; };
function recall(s) { let k; try { k = JSON.parse(told.get(s)); } catch { return; } const m = meta(), [a, r] = k; if (Array.isArray(a)) m.auto = a; else delete m.auto; if (r !== 0) m.real = r; else if (m.real !== true) delete m.real; }
let marked = '';
export function mark() { marked = tell(snap()); if (S.back[S.back.length - 1] !== marked) S.back.push(marked); if (S.back.length > 60) S.back.shift(); S.fwd = []; if (!past) past = setTimeout(savePast, 300); }
/* after a change that came to nothing: forget the step */
export function unmark() { if (S.back[S.back.length - 1] === snap()) S.back.pop(); }
function swap(from, to) { let x; do { x = from.pop(); } while (x && x === snap()); if (!x) return false; const r = clean(JSON.parse(x)); if (!r) return false; if (r.id === S.room.id) { if (S.room.name) r.name = S.room.name; else delete r.name; } /* a new name is no step */ to.push(tell(snap())); recall(x); put(r); savePast(); return true; }
export const undo = () => swap(S.back, S.fwd), redo = () => swap(S.fwd, S.back);
/* the room as it is from now on */
export function put(r) { const i = S.rooms.findIndex(q => q.id === r.id); if (i >= 0) S.rooms[i] = r; else S.rooms.push(r); S.room = r; if (S.sel && !r.items.some(q => q.id === S.sel)) S.sel = null; save(); }

export function newRoom() { const r = firstRoom(); r.id = freshId(); S.rooms.push(r); openRoom(r.id); return r; }
export function openRoom(id) { const r = S.rooms.find(q => q.id === id); if (!r) return; S.room = r; S.sel = null; S.back = []; S.fwd = []; save(); savePast(); }
/* the steps no longer lead anywhere sensible (a piece went to another room, another tab changed this one): also the copy that outlives a reload */
export function forget() { S.back = []; S.fwd = []; savePast(); }
export function removeRoom(id) { const i = S.rooms.findIndex(q => q.id === id); if (i < 0) return null; const [r] = S.rooms.splice(i, 1), was = clone(S.meta[id]); S.gone.push(id); if (S.room.id === id) { if (S.rooms.length) openRoom(S.rooms.slice().sort((a, b) => (meta(b.id).t || 0) - (meta(a.id).t || 0))[0].id); else newRoom(); } save(); return () => { revive(id); S.rooms.splice(i, 0, r); if (was) S.meta[id] = was; openRoom(id); }; } // the way in, its boxes and where the room came from belong to it
/* did the person do anything with it? An untouched example is no room of theirs. */
export const touched = r => r.items.length > 0 || !r.guess.size || !r.guess.door || !!r.name || !!(S.meta[r.id] && S.meta[r.id].mine);
/* pictures without the name of the app: chosen once, kept with the rooms */
export const plain = () => !!(S.meta.start && S.meta.start.plain);
export function setPlain(on) { (S.meta.start || (S.meta.start = {})).plain = on ? 1 : 0; save(); }
export function nameOf(r) { if (r.name) return r.name; const k = r.items.map(i => i.kind), has = (...a) => a.some(q => k.includes(q)), n = has('sink', 'hob', 'fridge') ? 'g_kitchen' : has('bed', 'single', 'crib') ? 'g_bedroom' : has('sofa', 'corner', 'tv') ? 'g_living' : has('dining', 'round') ? 'g_dining' : has('desk') ? 'g_work' : has('wc', 'bath', 'shower') ? 'g_bath' : { bedroom: 'g_bedroom', kitchen: 'g_kitchen', dining: 'g_dining', office: 'g_work', bath: 'g_bath', hall: 'g_hall' }[r.type]; return n ? t(n) : t('aRoom', { n: Math.max(1, S.rooms.indexOf(r) + 1) }); }
export { make, thing };

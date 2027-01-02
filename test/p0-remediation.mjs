/* Deterministic Node regression suite for PITHAMI v10 Remediation (P0.1–P0.7, P1.1, P1.2, P1.3).
   Tests geometry, provenance, floor-plan door preservation, multi-tab storage transactions,
   RoomPlan + benchmark evaluator, delivery breakdown + route overrides, dormant payment fail-closed gates,
   tagged Unicode PDF generation + direct CMap text extraction, PWA core shell bounds, and preserved arithmetic. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { firstRoom, make, setSize, blocked } from '../site/js/fit.js';
import { corners as geomCorners, inside, walls } from '../site/js/geom.js';
import { toWorld as world3d, corners as corners3d } from '../site/js/three/base.js';
import { fitNow } from '../site/js/core.js';
import { clean, pack, unpack } from '../site/js/share-code.js';
import { M, spot, hardest, provenance, wallM, heightM, openM, certain } from '../site/js/sure.js';
import { sizeStatus, roomLabel, ceilingText, estimatedRoom } from '../site/js/status.js';
import { preset, measure, place, adoptPose, asRoom, readLength } from '../site/js/quick-fit.js';
import { toRooms } from '../site/js/trace.js';
import { pass } from '../site/js/path.js';
import { shipment, sure as sureWay, breakdown, routeOverrides, linkDoor } from '../site/js/delivery.js';
import { read as readRoomPlan, POLICY as RP_POLICY } from '../site/js/roomplan.js';
import { measure as matMeasure, paint as calcPaint, boards as calcBoards } from '../site/js/materials.js';
import { classifyOffer } from '../site/js/pay.js';
import { SITE } from '../site/js/site.js';
import { evaluateTrials } from './benchmark-eval.mjs';
import { photo as kitPhoto } from './photo-kit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);

/* ================= P0.1: Photo geometry honesty & 4-tier provenance ================= */
{
  const draft = firstRoom(377, 421);
  draft.guess = { size: true, height: true, photo: true, verified: true, door: true, window: true, draft: true };
  draft.items = [make('sofa', { x: 180, y: 180, w: 200, d: 90, h: 80 })];
  const cleaned = clean(draft);
  assert.equal(cleaned.guess.draft, true);
  assert.equal(cleaned.guess.verified, false, 'draft room can never be verified');
  assert.equal(provenance(cleaned), 'no_geometry');
  assert.equal(wallM(cleaned, 0).gone, true);
  assert.equal(heightM(cleaned).gone, true);
  assert.equal(estimatedRoom(cleaned), true);
  assert(!roomLabel(cleaned).includes('270'), 'draft roomLabel must not print placeholder 270 cm ceiling');
  assert.equal(ceilingText(cleaned, cleaned.items[0]), '');
  assert(spot(cleaned, cleaned.items[0]).every(s => s.state === 'unsure' && s.soft), 'draft room never yields definite fits or no');

  const roundtrip = unpack('#r=' + pack(cleaned));
  assert.equal(roundtrip.guess.draft, true);
  assert.equal(roundtrip.guess.verified, false);
  assert.equal(provenance(roundtrip), 'no_geometry');

  const illus = clean({ ...firstRoom(400, 350), guess: { size: false, height: false, photo: true, verified: true, illustrative: true }, items: [make('sofa', { x: 200, y: 150, w: 200, d: 90, h: 80 })] });
  assert.equal(illus.guess.illustrative, true);
  assert.equal(illus.guess.verified, false);
  assert.equal(provenance(illus), 'illustrative');
  assert.notEqual(hardest(spot(illus, illus.items[0])).state, 'fits', 'illustrative draft excluded from definite fits');
  assert.equal(unpack('#r=' + pack(illus)).guess.illustrative, true);

  const cal = clean({ ...firstRoom(400, 350), guess: { size: false, height: false, photo: true, verified: false }, sure: { walls: [400, 350, 400, 350].map(v => M(v, 'cal', { e: 4 })), h: M(270, 'cal', { e: 4 }) } });
  assert.equal(provenance(cal), 'calibrated_estimate');
  assert.match(sizeStatus(cal), /Estimated/i);

  const meas = clean({ ...firstRoom(400, 350), guess: { size: false, height: false, photo: false, verified: true } });
  assert.equal(provenance(meas), 'measured');
  console.log('PASS P0.1 provenance tiers, draft safety, share-code roundtrip, no fake ceiling');
}

/* ================= P0.2: Quick Fit -> Planner diagonal pose handoff & 2D/3D parity ================= */
{
  // Exact brief reproduction: 200x200x220 cm room, 220x40x100 cm sofa
  const raw = { ...preset('sofa', { W: 200, D: 200, H: 220, entered: true }), w: 220, d: 40, h: 100, custom: true, r: 0 };
  const m0 = measure(raw);
  assert.equal(m0.diagonal, true);
  assert.equal(m0.pose?.mode, 'diagonal');
  assert.equal(m0.pose?.r, 45);
  assert.deepEqual([m0.pose.x, m0.pose.y], [100, 100]);

  const adopted = adoptPose(raw);
  assert.equal(adopted.r, 45);
  const m1 = measure(adopted);
  assert.equal(m1.state, 'fits');
  assert.equal(m1.onlyDiagonal, true);
  assert(m1.across > 16 && m1.depth > 16 && m1.height === 120);

  // Handoff to planner room (both from adopted AND directly from raw unrotated diagonal trial)
  for (const src of [adopted, raw]) {
    const r = asRoom(src);
    const it = r.items[0];
    assert.equal(it.r, 45);
    assert.deepEqual([it.x, it.y, it.w, it.d, it.h, r.h], [100, 100, 220, 40, 100, 220]);
    assert.equal(blocked(r, it).length, 0, 'diagonal pose must stand strictly inside 200x200 room');
    assert.notEqual(fitNow(r, it).state, 'no', 'planner engine accepts transferred diagonal pose');
    // 2D vs 3D coordinate convention parity
    const c2d = geomCorners(it), c3d = corners3d(it);
    for (let k = 0; k < 4; k++) {
      assert(Math.abs(c2d[k][0] - c3d[k][0]) < 1e-6 && Math.abs(c2d[k][1] - c3d[k][1]) < 1e-6, '2D/3D corner parity');
      assert(inside(r.poly, c2d[k][0], c2d[k][1]), 'every corner inside room');
    }
    const w3 = world3d(it, it.w / 2, it.d / 2);
    assert(Math.abs(w3[0] - c2d[2][0]) < 1e-6 && Math.abs(w3[1] - c2d[2][1]) < 1e-6);
    // Save / share round-trip preserves diagonal angle
    const rt = unpack('#r=' + pack(r));
    assert.equal(rt.items[0].r, 45);
    assert.equal(blocked(rt, rt.items[0]).length, 0);
  }

  // Obstruction: adding a blocking object in the middle causes valid rejection
  const rObs = asRoom(adopted);
  rObs.items.push(make('coffee', { id: 'obs', x: 100, y: 100, w: 60, d: 60, h: 45 }));
  assert(blocked(rObs, rObs.items[0]).some(b => b.with === 'obs'), 'obstruction detected');

  // Ordinary Quick Fit unchanged: 320x260 + 228x95 -> 92 / 165
  const ord = measure({ ...preset('sofa', { W: 320, D: 260, H: null, entered: true }), w: 228, d: 95, custom: true, r: 0 });
  assert.deepEqual([ord.state, ord.across, ord.depth], ['fits', 92, 165]);
  // Narrow clearance (< 3 cm) -> tight; wardrobe 240 under 220 -> rejected by 20 cm
  const tight = measure({ ...preset('sofa', { W: 200, D: 200, H: 220, entered: true }), w: 240, d: 40, h: 100, r: 45 });
  assert.equal(tight.state, 'tight');
  const tall = measure({ ...preset('wardrobe', { W: 300, D: 300, H: 220, entered: true }), w: 100, d: 60, h: 240, r: 0 });
  assert.deepEqual([tall.state, tall.height], ['no', -20]);
  // Unit conversion parity
  assert.equal(readLength('2', 'W', 'm'), 200);
  assert.equal(readLength('78.74', 'W', 'in'), 200);
  console.log('PASS P0.2 diagonal pose handoff, 2D/3D parity, obstructions, units, ordinary fits');
}

/* ================= P0.3: Floor plan door preservation (CW & CCW + heights) ================= */
{
  const scale = { first: { a: [0, 0], b: [400, 0], cm: 400, about: false } };
  const polyCW = [[0, 0], [400, 0], [400, 300], [0, 300]];
  // Exact same physical top wall (0,0)-(400,0) in reversed vertex order: wall 2 runs (400,0)->(0,0)
  const polyCCW = polyCW.slice().reverse();
  const doorPhys = room => {
    const o = room.openings[0], w = walls(room.poly)[o.wall];
    const p1 = [w.a[0] + w.t[0] * o.at, w.a[1] + w.t[1] * o.at];
    const p2 = [w.a[0] + w.t[0] * (o.at + o.w), w.a[1] + w.t[1] * (o.at + o.w)];
    const hingePt = o.hinge === 'b' ? p2 : p1;
    const pts = [p1, p2].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return { id: o.id, pts, hingePt, w: o.w, h: o.h, swing: o.swing };
  };

  // Case 1: Forward vs reversed identical outline + supplied height 185 + custom door identity + hinge
  const [rFwd] = toRooms({ ...scale, rooms: [{ k: 1, type: 'living', poly: polyCW, doors: [{ id: 'entry', kind: 'door', wall: 0, at: 65, w: 85, h: 185, hinge: 'a', swing: 'in', confirmed: true }] }] }, k => k, 't1');
  const [rRev] = toRooms({ ...scale, rooms: [{ k: 1, type: 'living', poly: polyCCW, doors: [{ id: 'entry', kind: 'door', wall: 2, at: 400 - 65 - 85, w: 85, h: 185, hinge: 'b', swing: 'in', confirmed: true }] }] }, k => k, 't1');
  assert.deepEqual(doorPhys(rFwd), doorPhys(rRev), 'CW and CCW traced outlines yield identical physical door & hinge');
  assert.equal(rRev.openings[0].id, 'entry');
  assert.equal(rRev.openings[0].w, 85);
  assert.equal(rRev.openings[0].h, 185, 'supplied measured height 185 retained');
  assert.equal(rRev.openings[0].confirmed, true);
  assert.equal(rRev.guess.door, false);

  // Case 2: Reversed polygon with door on wall 0 (e.g., [[0,0],[0,300],[400,300],[400,0]], wall 0 start 65 width 85)
  const polyCCW2 = [[0, 0], [0, 300], [400, 300], [400, 0]];
  const [rRev2] = toRooms({ ...scale, rooms: [{ k: 1, type: 'living', poly: polyCCW2, doors: [{ id: 'd0', kind: 'door', wall: 0, at: 65, w: 85, hinge: 'a', swing: 'in' }] }] }, k => k, 't2');
  assert.equal(rRev2.openings.length, 1, 'no spurious default door added');
  assert.equal(rRev2.openings[0].id, 'd0');
  assert.equal(rRev2.openings[0].w, 85);
  const phys2 = doorPhys(rRev2);
  assert.deepEqual(phys2.pts, [[0, 65], [0, 150]], 'physical segment preserved on left wall');
  assert.deepEqual(phys2.hingePt, [0, 65], 'hinge stays at (0, 65) after reversal');
  // 2D input omitted height -> explicitly unknown (gone: true) -> CANNOT yield definite 'fits' in delivery!
  assert.equal(openM(rRev2, rRev2.openings[0], 'h').gone, true, '2D unmeasured height marked gone:true');
  const linkedUnknown = { kind: 'door', room: 'd0', w: 85, h: rRev2.openings[0].h, set: {} };
  const shUnknown = shipment([linkedUnknown], [[60, 50, 120]], 3, sureWay(pass, rRev2, s => s.map(v => M(v, 'tape'))));
  assert.notEqual(shUnknown.state, 'fits', 'unknown 2D door height cannot yield definite delivery fit');

  // Case 3: Multi-door + window + hinge preservation + confirmed measured door rejects 200x65x190
  const [rMulti] = toRooms({ ...scale, rooms: [{ k: 1, type: 'living', poly: polyCCW2, doors: [
    { id: 'dA', kind: 'door', wall: 0, at: 20, w: 80, h: 185, hinge: 'a', swing: 'in', confirmed: true },
    { id: 'dB', kind: 'door', wall: 1, at: 100, w: 90, h: 205, hinge: 'b', swing: 'out', confirmed: true },
    { id: 'w1', kind: 'window', wall: 2, at: 50, w: 120, h: 130, sill: 90 }
  ] }] }, k => k, 't3');
  assert.equal(rMulti.openings.length, 3);
  const obsDoor = { kind: 'door', room: 'dA', w: 80, h: 185, set: {} };
  linkDoor(obsDoor, rMulti);
  assert.equal(shipment([obsDoor], [[200, 65, 190]], 3, sureWay(pass, rMulti, s => s.map(v => M(v, 'typed')))).state, 'no');
  console.log('PASS P0.3 CW/CCW door remapping, identity, hinges, unknown 2D height safety, measured door delivery');
}

/* ================= P0.4: Multi-tab storage isolation, 3-way merge & conflict preservation ================= */
{
  const backing = new Map();
  let failQuota = false;
  globalThis.localStorage = {
    getItem: k => backing.has(k) ? backing.get(k) : null,
    setItem: (k, v) => { if (failQuota) throw new DOMException('QuotaExceededError'); backing.set(k, String(v)); },
    removeItem: k => backing.delete(k)
  };
  globalThis.location = { search: '', pathname: '/en/', hash: '' };
  globalThis.history = { state: null, replaceState() { } };

  // Two genuinely independent module instances representing Tab 1 and Tab 2 sharing one localStorage
  const tab1 = await import('../site/js/store.js?tab=1');
  const tab2 = await import('../site/js/store.js?tab=2');

  const rA = setSize(firstRoom(), 300, 300); rA.id = 'roomA'; rA.name = 'Room A'; rA.guess.size = false;
  const rB = setSize(firstRoom(), 400, 300); rB.id = 'roomB'; rB.name = 'Room B'; rB.guess.size = false;
  backing.set('pithami.2', JSON.stringify({
    v: 2, lang: 'en', now: 'roomA', screen: 'answer', sel: null,
    meta: { start: { unit: 'm' }, roomA: { t: 1000, cmp: ['ektorp'] }, roomB: { t: 1000 } },
    rooms: [rA, rB]
  }));

  tab1.load();
  tab2.load();

  // Exact brief reproduction: Tab 1 sets A=310 and saves; Tab 2 modifies ONLY B=405 and saves
  tab1.S.rooms[0] = setSize(tab1.S.rooms[0], 310, 300);
  tab1.S.room = tab1.S.rooms[0];
  tab1.save();

  tab2.S.rooms[1] = setSize(tab2.S.rooms[1], 405, 300);
  tab2.S.room = tab2.S.rooms[1];
  tab2.save();

  const saved = JSON.parse(backing.get('pithami.2'));
  const wA = saved.rooms.find(r => r.id === 'roomA').poly[1][0];
  const wB = saved.rooms.find(r => r.id === 'roomB').poly[1][0];
  assert.deepEqual([wA, wB], [310, 405], 'disjoint tab edits retain BOTH A=310 and B=405');
  assert.equal(saved.meta.start.unit, 'm', 'units preserved');
  assert.deepEqual(saved.meta.roomA.cmp, ['ektorp'], 'comparison state preserved');

  // Idle Tab 1 flush() on pagehide/visibilitychange must NOT clobber B=405!
  tab1.flush();
  const afterFlush = JSON.parse(backing.get('pithami.2'));
  assert.equal(afterFlush.rooms.find(r => r.id === 'roomB').poly[1][0], 405, 'clean flush never writes stale snapshot');

  // Same-room DISJOINT edits (Tab 1 renames A, Tab 2 edits A's ceiling h=295) -> safe 3-way merge!
  tab1.syncNow(); tab2.syncNow();
  tab1.S.rooms.find(r => r.id === 'roomA').name = 'Salon';
  tab1.save();
  tab2.S.rooms.find(r => r.id === 'roomA').h = 295;
  tab2.save();
  const merged = JSON.parse(backing.get('pithami.2')).rooms.find(r => r.id === 'roomA');
  assert.deepEqual([merged.name, merged.h], ['Salon', 295], 'disjoint same-room edits merge cleanly');
  assert.equal(tab2.S.conflicts.length, 0);

  // Same-room CONCURRENT CONFLICT (Tab 1 sets A=315, Tab 2 sets A=325 without syncing) -> visible conflict, neither lost
  tab1.syncNow(); tab2.syncNow();
  const i1 = tab1.S.rooms.findIndex(r => r.id === 'roomA');
  tab1.S.rooms[i1] = setSize(tab1.S.rooms[i1], 315, 300);
  tab1.save();
  const i2 = tab2.S.rooms.findIndex(r => r.id === 'roomA');
  tab2.S.rooms[i2] = setSize(tab2.S.rooms[i2], 325, 300);
  tab2.save();
  assert.equal(tab2.S.conflicts.length, 1, 'same-field concurrent edit raises visible conflict');
  assert.equal(tab2.S.conflicts[0].theirs.poly[1][0], 315);
  assert.equal(tab2.S.conflicts[0].mine.poly[1][0], 325);
  // Resolving as 'both' keeps both 325 and 315 as separate rooms
  tab2.resolveConflict('roomA', 'both');
  const resolved = JSON.parse(backing.get('pithami.2'));
  assert.equal(resolved.rooms.length, 3);
  assert(resolved.rooms.some(r => r.poly[1][0] === 325) && resolved.rooms.some(r => r.poly[1][0] === 315));

  // Quota error safety: does not throw and sets S.full
  failQuota = true;
  tab2.S.rooms[0].name = 'QuotaTest';
  tab2.save();
  assert.equal(tab2.S.full, true);
  failQuota = false;
  console.log('PASS P0.4 multi-tab A=310 & B=405, clean flush, 3-way merge, conflict resolution, quota handling');
}

/* ================= P0.5: RoomPlan honesty & empirical benchmark evaluator ================= */
{
  assert.equal(RP_POLICY.calibrated, false, 'RoomPlan planning margins explicitly marked uncalibrated');
  const wall = (a, c, l, u) => ({ category: { wall: {} }, confidence: { high: {} }, dimensions: [l, 2.6, 0], transform: [u[0], 0, u[1], 0, 0, 1, 0, 0, -u[1], 0, u[0], 0, a, 0, c, 1] });
  const partialDoor = { ...wall(1, 3, 0.85, [1, 0]), category: { door: {} }, dimensions: [0.85, 2.05, 0], completedEdges: ['left', 'bottom'] };
  const rp = readRoomPlan({ walls: [wall(2, 0, 4, [1, 0]), wall(4, 1.5, 3, [0, 1]), wall(2, 3, 4, [1, 0]), wall(0, 1.5, 3, [0, 1])], doors: [partialDoor], windows: [], openings: [], objects: [] });
  assert.equal(rp.ok, true);
  assert.equal(rp.room.openings[0].sure.w.gone, true, 'incomplete door width edge marked gone:true');
  assert.equal(rp.room.openings[0].sure.h.gone, true, 'incomplete door height edge marked gone:true');

  // Benchmark evaluator statistical checks
  const real = { deviceModel: 'iPhone16,1', synthetic: false, truthTool: 'class2_tape', measuredAt: '2027-01-10T11:30:00Z' }, T = { length: 400, width: 300, height: 260, doorW: 80, doorH: 200 };
  const evalOut = evaluateTrials([
    { ...real, trialId: '1', roomId: 'r1', deviceClass: 'ios_lidar_companion', method: 'lidar', abstained: false, truth: { length: 400, width: 300, height: 260, doorW: 80, doorH: 200 }, measured: { length: 402, width: 299, height: 258, doorW: 81, doorH: 200 }, verdictChecks: [{ actualClearanceCm: -1, predictedState: 'tight' }, { actualClearanceCm: 12, predictedState: 'fits' }] },
    { ...real, trialId: '2', roomId: 'r1', deviceClass: 'ios_lidar_companion', method: 'lidar', abstained: false, truth: { length: 400, width: 300, height: 260, doorW: 80, doorH: 200 }, measured: { length: 404, width: 298, height: 262, doorW: 80, doorH: 199 }, verdictChecks: [{ actualClearanceCm: -2, predictedState: 'no' }] },
    { ...real, trialId: '3', roomId: 'r2', deviceClass: 'ios_lidar_companion', method: 'lidar', abstained: true, truth: T }
  ]);
  const stat = evalOut['ios_lidar_companion::lidar'];
  assert.equal(stat.trials, 3);
  assert.equal(stat.status, 'UNVERIFIED', 'must stay UNVERIFIED below 12 rooms');
  assert.equal(stat.falsePositiveFits.count, 0);
  assert(stat.abstentionRate > 0.3 && stat.errorsCm.length.p50 === 3 && stat.repeatabilityCm.length.sdCm > 0);
  assert(stat.missing.length >= 4);
  // A set that is large enough but wrong or incomplete must never qualify; only a complete and accurate one does
  const set = (edit = t => t) => Array.from({ length: 20 }, (_, i) => {
    const r = i < 12 ? i : Math.floor((i - 12) / 2), truth = { length: 400 + r, width: 300 + r, height: 260, doorW: 80, doorH: 203 };
    return edit({ ...real, trialId: 't' + i, roomId: 'q' + r, deviceClass: 'ios_lidar_companion', method: 'lidar', abstained: false, truth, measured: Object.fromEntries(Object.entries(truth).map(([k, v]) => [k, v + (i % 3 - 1)])), verdictChecks: [{ actualClearanceCm: -12, predictedState: 'no' }, { actualClearanceCm: -2, predictedState: 'tight' }, { actualClearanceCm: 1, predictedState: 'tight' }, { actualClearanceCm: 14, predictedState: 'fits' }] });
  }), judge = edit => evaluateTrials(set(edit))['ios_lidar_companion::lidar'], keep = (t, o) => ({ ...t, ...o });
  assert.deepEqual([judge().status, judge().missing, judge().coverage], ['QUALIFIED', [], 1]);
  /* forty checks that do not say what the app answered: no evidence, and no low share of wrong answers either */
  const silent = judge(t => keep(t, { verdictChecks: [{ actualClearanceCm: -12 }, { actualClearanceCm: -2 }] }));
  assert.equal(silent.status, 'UNVERIFIED'); assert.deepEqual([silent.falsePositiveFits.negativeClearanceChecks, silent.falsePositiveFits.rate, silent.rejected.length, silent.trials], [0, null, 20, 0]);
  /* the 95th percentile is a measured error, not a value between two */
  const odd = judge(t => t.trialId === 't0' ? keep(t, { measured: { ...t.measured, length: t.truth.length + 9 } }) : t); assert.equal(odd.errorsCm.length.p95, 1); assert.equal(odd.errorsCm.length.max, 9);
  const bad = {
    'errors of 200 cm': t => keep(t, { measured: { ...t.measured, length: t.truth.length + 200 } }),
    'no door height': t => keep(t, { measured: { ...t.measured, doorH: undefined } }),
    'nothing that does not fit': t => keep(t, { verdictChecks: [{ actualClearanceCm: 1, predictedState: 'fits' }] }),
    'only two repeats': t => +t.trialId.slice(1) > 15 ? keep(t, { abstained: true }) : t,
    'one wrong yes': t => t.trialId === 't3' ? keep(t, { verdictChecks: [...t.verdictChecks, { actualClearanceCm: -1, predictedState: 'fits' }] }) : t,
    'made up': t => keep(t, { synthetic: true }),
    'not said whether it is real': t => keep(t, { synthetic: undefined }),
    'no true height': t => t.trialId === 't5' ? keep(t, { truth: { ...t.truth, height: undefined } }) : t,
    'no device model': t => t.trialId === 't5' ? keep(t, { deviceModel: '' }) : t,
    'a line twice': t => t.trialId === 't5' ? keep(t, { trialId: 't4' }) : t,
    'another word for the answer': t => keep(t, { verdictChecks: t.verdictChecks.map(c => ({ ...c, predictedState: 'maybe' })) }),
    'never decides': t => keep(t, { verdictChecks: t.verdictChecks.map(c => ({ ...c, predictedState: 'unsure' })) }),
    'a wrong no': t => t.trialId === 't3' ? keep(t, { verdictChecks: [...t.verdictChecks, { actualClearanceCm: 3, predictedState: 'no' }] }) : t,
    'unknown method': t => keep(t, { method: 'guessing' })
  };
  for (const [why, edit] of Object.entries(bad)) { const out = Object.values(evaluateTrials(set(edit)))[0]; assert.equal(out.status, 'UNVERIFIED', why); assert(out.missing.length, why); }
  console.log('PASS P0.5 RoomPlan opening-edge honesty & empirical benchmark evaluator');
}

/* ================= P0.6: Delivery path 4-part verdicts, cartons vs assembled, route overrides ================= */
{
  const room = setSize(firstRoom(), 400, 350);
  room.guess = { size: false, height: false, door: false, window: false, photo: false, verified: true };
  room.openings = [{ id: 'd1', kind: 'door', wall: 0, at: 50, w: 80, h: 185, sill: 0, hinge: 'a', swing: 'in', confirmed: true }];

  // Case A: Fits room, cannot enter 80x185 door (200x65x190)
  const shBlocked = shipment([{ kind: 'door', room: 'd1', w: 80, h: 185, set: {} }], [[200, 65, 190]], 3, sureWay(pass, room, s => s.map(v => M(v, 'typed'))));
  const bA = breakdown(shBlocked, 'fits', room);
  assert.deepEqual([bA.roomFit, bA.openings, bA.turns, bA.continuousRoute], ['fits', 'no', 'none', 'no']);

  // Case B: 180x70x80 passes 80x185 door AND 110x110 turn individually, but continuousRoute is NOT 'fits'
  const routeB = [
    { kind: 'door', room: 'd1', w: 80, h: 185, set: {} },
    { kind: 'corner', a: 110, b: 110, h: 240, set: { a: 1, b: 1, h: 1 } }
  ];
  const shIndep = shipment(routeB, [[180, 70, 80]], 3, sureWay(pass, room, s => s.map(v => M(v, 'typed'))));
  assert.equal(shIndep.continuous, false);
  const bB = breakdown(shIndep, 'fits', room);
  assert.deepEqual([bB.openings, bB.turns, bB.continuousRoute], ['fits', 'fits', 'unsure']);

  // Case C: Explicit independent route height override distinguished from linked room door
  const overridden = { kind: 'door', room: 'd1', w: 80, h: 205, set: { h: 1 } };
  linkDoor(overridden, room);
  assert.equal(overridden.w, 80);
  assert.equal(overridden.h, 205, 'explicit route height override preserved');
  assert.deepEqual(routeOverrides(overridden, room).overrides, ['h']);
  console.log('PASS P0.6 4-part delivery breakdown, non-continuous safety, explicit route overrides');
}

/* ================= P0.7: Dormant payment fail-closed & delivery lifecycle ================= */
{
  assert.deepEqual(SITE, { pay: false, count: false }, 'production payment and analytics switches stay OFF');
  assert.equal(classifyOffer({ enabled: false }).status, 'disabled');
  assert.equal(classifyOffer({ enabled: false, reason: 'unavailable' }).status, 'unavailable');
  assert.equal(classifyOffer(null).status, 'unavailable');
  assert.equal(classifyOffer({ enabled: true, amount: -5 }).status, 'unavailable');
  assert.equal(classifyOffer({ enabled: true, amount: 1900, currency: 'eur', refundDays: 14, seller: 'X', contact: 'x@y.z', terms: { en: 'a', el: 'α' }, privacy: { en: 'b', el: 'β' } }).status, 'enabled');

  // Verify pay.gate() fails CLOSED on transient unavailability when payEnabled=true
  const { offer: clientOffer, gate: clientGate, recordDelivery, lifecycle } = await import('../site/js/pay.js');
  const prevFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error('network down'); };
    assert.equal((await clientOffer(false)).status, 'free');
    assert.equal((await clientOffer(true)).status, 'unavailable');
    // Stub DOM #toast so say() doesn't fail in Node if called
    globalThis.document = {
      querySelector: () => ({ replaceChildren() {}, classList: { add() {}, remove() {} }, style: {}, getBoundingClientRect: () => ({ height: 0, bottom: 0 }), offsetHeight: 0 }),
      createElement: () => ({ append() {}, setAttribute() {}, addEventListener() {}, style: {} }),
      createTextNode: s => s
    };
    assert.equal(await clientGate({}, true), false, 'gate fails closed on network outage (no entitlement leakage)');
    globalThis.fetch = async () => ({ ok: true, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => ({ enabled: false, reason: 'unavailable' }) });
    assert.equal(await clientGate({}, true), false, 'gate fails closed on server unavailable');
    globalThis.fetch = async () => ({ ok: true, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => ({ enabled: false }) });
    assert.equal(await clientGate({}, true), true, 'gate opens on intentional disabled mode');
    recordDelivery('rendered', 'preview');
    recordDelivery('download_requested', 'pdf');
    assert.deepEqual(lifecycle().map(e => e.stage), ['rendered', 'download_requested']);
  } finally {
    try { (await import('../site/js/dom.js')).hush(); } catch {}
    globalThis.fetch = prevFetch;
    delete globalThis.document;
  }
  console.log('PASS P0.7 fail-closed offer gating, no entitlement leakage, separated delivery lifecycle');
}

/* ================= P1.1: Tagged selectable Unicode PDF 1.4 CMap extraction ================= */
{
  const prevMM = globalThis.matchMedia;
  if (!globalThis.matchMedia) globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  const { pdf } = await import('../site/js/print.js');
  if (!prevMM) delete globalThis.matchMedia;
  // Mock 2 pages with English + Greek Unicode text runs
  const fakeJpg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]);
  const p1 = { width: 100, height: 140, _jpegBytes: fakeJpg, _pdfText: [
    { text: 'Report: Living room — EKTORP 228 × 95 cm', x: 14, y: 20, mm: 8, tag: 'H1', align: 'left', widthMm: 120 },
    { text: 'Συμπέρασμα: χωράει με 78,2 εκ. · Κουτιά ±1 εκ.', x: 14, y: 35, mm: 4, tag: 'P', align: 'left', widthMm: 140 }
  ] };
  const p2 = { width: 100, height: 140, _jpegBytes: fakeJpg, _pdfText: [
    { text: 'Παραδοχές και όρια · Page 2 of 2', x: 14, y: 20, mm: 5, tag: 'H2', align: 'left', widthMm: 100 }
  ] };
  const blob = await pdf([p1, p2], 'a4', { title: 'Έκθεση EKTORP', lang: 'el' });
  const rawPdf = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert(rawPdf.startsWith('%PDF-1.4\n'), 'PDF 1.4 header');
  assert(rawPdf.slice(0, 1200).includes('/Count 2 '), 'page count in first 1200 bytes');
  assert(rawPdf.includes('/MarkInfo << /Marked true >>'), 'marked tagged PDF');
  assert(rawPdf.includes('/StructTreeRoot '), 'structure tree root present');
  assert(rawPdf.includes('/Lang (el)'), 'document language set');
  assert(rawPdf.includes('/Subtype /Type3'), 'Type3 Unicode font emitted');
  assert(rawPdf.includes('/ToUnicode '), 'ToUnicode CMap emitted');

  // Parse the ToUnicode CMap and decode every <hex> Tj operator in the PDF to verify verbatim extraction
  const cmap = new Map();
  for (const m of rawPdf.matchAll(/<([0-9A-F]{2})>\s*<([0-9A-F]{4,8})>/g)) {
    const code = m[1], hex = m[2];
    let ch = '';
    for (let i = 0; i < hex.length; i += 4) ch += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
    cmap.set(code, ch);
  }
  const extracted = [];
  for (const m of rawPdf.matchAll(/<([0-9A-F]+)>\s*Tj/g)) {
    let s = '';
    for (let i = 0; i < m[1].length; i += 2) s += cmap.get(m[1].slice(i, i + 2)) || '?';
    extracted.push(s);
  }
  const allText = extracted.join('\n');
  assert(allText.includes('Report: Living room — EKTORP 228 × 95 cm'), 'English text extracted verbatim');
  assert(allText.includes('Συμπέρασμα: χωράει με 78,2 εκ. · Κουτιά ±1 εκ.'), 'Greek text extracted verbatim');
  assert(allText.includes('Παραδοχές και όρια · Page 2 of 2'), 'Page 2 extracted verbatim');
  console.log('PASS P1.1 tagged PDF 1.4 structure + verbatim English & Greek ToUnicode text extraction');
}

/* ================= P1.2 & P1.3: PWA core shell bounds, portable fixtures, preserved materials math ================= */
{
  const sw = fs.readFileSync(path.join(ROOT, 'site/sw.js'), 'utf8');
  const core = [...sw.match(/const CORE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const allFiles = [...sw.matchAll(/'([^']+)': 'sha256-/g)].map(m => m[1]);
  assert(core.length > 20 && core.length < allFiles.length / 2, `lean core shell (${core.length} vs ${allFiles.length} total)`);
  const indexHtml = fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8');
  const preloads = [...indexHtml.matchAll(/rel="modulepreload"/g)].length;
  assert(preloads < 24, `reduced homepage modulepreloads (${preloads} vs baseline 32)`);

  // Portable photo fixtures (no developer temp path dependency)
  for (const id of ['blank', 'dark', 'obstructed', 'low_confidence']) {
    const ph = kitPhoto(id);
    assert(ph.jpg.length > 20 && ph.lab.length === 512 * 512);
  }

  // Preserved material calculator arithmetic: 4x3x2.5 m room, 0.8x2 m opening -> 12 m2 floor, 33.4 m2 net wall, 2 coats @ 10 m2/L -> 6.68 L / 7 L, 10% waste & 2.2 m2 pack -> 6 packs
  const matRoom = { poly: [[0, 0], [400, 0], [400, 300], [0, 300]], h: 250, openings: [{ id: 'd1', kind: 'door', wall: 0, at: 50, w: 80, h: 200 }] };
  const matM = matMeasure(matRoom, 250);
  assert.equal(Math.round(matM.floor * 10) / 10, 12);
  assert.equal(Math.round(matM.net * 10) / 10, 33.4);
  const pCalc = calcPaint(matM, { coats: 2, cover: 10, ceiling: false });
  assert.equal(Math.round(pCalc.litres * 100) / 100, 6.68);
  assert.equal(pCalc.buy, 7);
  const fCalc = calcBoards(matM, { waste: 10, pack: 2.2 });
  assert.equal(fCalc.packs, 6);
  console.log('PASS P1.2/P1.3 lean PWA core shell, portable fixtures, preserved materials arithmetic');
}

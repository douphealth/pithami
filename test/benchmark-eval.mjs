/* Deterministic empirical benchmark evaluator for P0.5 physical-device room scans.
   Reads JSONL trials (see docs/BENCHMARK-PROTOCOL.md), computes repeatability SD, p50/p90/p95 errors
   for length/width/height/doorW/doorH, abstention rate, and false-positive 'fits' rate by device/method
   and actual clearance band. QUALIFIED needs every rule of docs/BENCHMARK-PROTOCOL.md §4; anything missing leaves it
   UNVERIFIED, and `missing` says what. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { off } from '../site/js/sure.js';

const AXES = ['length', 'width', 'height', 'doorW', 'doorH'];
const MIN_ROOMS_FOR_QUAL = 12;
const MIN_REPEAT_GROUPS = 4;
const MIN_REPEATS = 3;
/* none wrong out of 30 still allows a true rate of up to about 10 % (95 % confidence): fewer would prove nothing */
const MIN_NEGATIVE = 30;
const MIN_CLEAR = 10, MIN_DECIDED = 0.8; // clear cases the app has to decide, and the share of them (and of the scans) it must not pass up: whoever never answers is never wrong
/* every check says what the app answered, in the app's own words. Anything else is no evidence, and no silent "not a wrong yes" either */
const STATES = new Set(['fits', 'tight', 'unsure', 'no']), TOOLS = new Set(['class2_tape', 'laser']);
const MIN_NEAR = 10; // of them just too large, and as many that fit by less than 3 cm: there a wrong yes is likely
/* The error limit of a method is the doubt the app itself adds to a length from that source (sure.js). If real errors
   are larger than that, the app's "fits" is not covered. A method without such a source can never qualify. */
const SOURCE = { lidar: 'lidar', depth: 'depth', track: 'track', round: 'cal', photo: 'cal' };

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * (p / 100);
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  const v = lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  return Math.round(v * 100) / 100;
}

/* the 95th percentile as the next real value above it: between two values nothing is made smaller than it was */
const upper = (sorted, p) => sorted.length ? Math.round(sorted[Math.ceil(sorted.length * p / 100) - 1] * 100) / 100 : null;
const real = v => typeof v === 'number' && Number.isFinite(v), size = v => real(v) && v > 0;
/* what is wrong with one line of the file. A line that is not whole never counts for a method, and the method does not qualify while such a line is in its file */
export function faults(t) {
  const out = []; for (const k of ['trialId', 'roomId', 'deviceModel']) if (typeof t[k] !== 'string' || !t[k].trim()) out.push(k);
  if (t.synthetic !== false) out.push('synthetic must be false'); if (!TOOLS.has(t.truthTool)) out.push('truthTool'); if (!Number.isFinite(Date.parse(t.measuredAt))) out.push('measuredAt'); if (typeof t.abstained !== 'boolean') out.push('abstained');
  for (const a of AXES) { if (!size(t.truth?.[a])) out.push('truth.' + a); if (t.abstained !== true && !size(t.measured?.[a])) out.push('measured.' + a); }
  const C = t.verdictChecks; if (C !== undefined && !Array.isArray(C)) out.push('verdictChecks'); else (C || []).forEach((c, i) => { if (!c || !real(c.actualClearanceCm) || !STATES.has(c.predictedState)) out.push(`verdictChecks[${i}]`); });
  return out;
}

export function repeatabilitySd(groups) {
  // Pooled within-room standard deviation across repeated trials
  let ss = 0, df = 0;
  for (const vals of groups) {
    if (vals.length < 2) continue;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    for (const v of vals) ss += (v - mean) ** 2;
    df += vals.length - 1;
  }
  return df > 0 ? Math.round(Math.sqrt(ss / df) * 100) / 100 : null;
}

function clearanceBand(cm) {
  if (cm < -5) return 'lt_-5cm';
  if (cm < 0) return '-5_to_0cm';
  if (cm < 3) return '0_to_3cm';
  if (cm < 10) return '3_to_10cm';
  return 'gte_10cm';
}

export function evaluateTrials(trials) {
  if (!Array.isArray(trials)) throw new TypeError('trials must be an array');
  const buckets = new Map(); let unreadable = 0;
  for (const tr of trials) {
    if (!tr || typeof tr !== 'object' || !tr.deviceClass || !tr.method) { unreadable++; continue; }
    const key = `${tr.deviceClass}::${tr.method}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(tr);
  }

  const report = {};
  for (const [key, all] of buckets.entries()) {
    const ids = new Set(), wrong = [], list = []; for (const t of all) { const f = faults(t); if (ids.has(t.trialId)) f.push('trialId used twice'); ids.add(t.trialId); if (f.length) wrong.push({ trialId: t.trialId ?? null, faults: f }); else list.push(t); }
    const method = all[0].method;
    const rooms = new Set(list.map(t => t.roomId).filter(Boolean));
    const abstained = list.filter(t => t.abstained === true).length;
    const completed = list.filter(t => !t.abstained);

    const errors = {};
    const repeat = {};
    for (const axis of AXES) {
      const absErrs = [], shares = [];
      const byRoom = new Map();
      for (const tr of completed) {
        const tv = tr.truth?.[axis], mv = tr.measured?.[axis];
        if (typeof tv === 'number' && Number.isFinite(tv) && typeof mv === 'number' && Number.isFinite(mv)) {
          absErrs.push(Math.abs(mv - tv));
          if (SOURCE[method]) shares.push(Math.abs(mv - tv) / off(mv, SOURCE[method]));
          if (tr.roomId) {
            if (!byRoom.has(tr.roomId)) byRoom.set(tr.roomId, []);
            byRoom.get(tr.roomId).push(mv);
          }
        }
      }
      absErrs.sort((a, b) => a - b); shares.sort((a, b) => a - b);
      errors[axis] = {
        n: absErrs.length,
        p50: percentile(absErrs, 50),
        p90: percentile(absErrs, 90),
        p95: upper(absErrs, 95),
        max: absErrs.length ? Math.round(absErrs[absErrs.length - 1] * 100) / 100 : null,
        p95OfLimit: upper(shares, 95) // above 1: larger than the app allows for
      };
      const multi = [...byRoom.values()].filter(v => v.length >= 2);
      repeat[axis] = { groups: multi.length, sdCm: repeatabilitySd(multi) };
    }

    const byClearance = {};
    let negTotal = 0, falsePositives = 0, falseNo = 0, checks = 0, open = 0; const clear = { yes: 0, saidYes: 0, no: 0, saidNo: 0 };
    for (const tr of completed) {
      for (const c of Array.isArray(tr.verdictChecks) ? tr.verdictChecks : []) {
        checks++; if (c.predictedState === 'unsure') open++; if (c.actualClearanceCm >= 0 && c.predictedState === 'no') falseNo++;
        if (c.actualClearanceCm >= 10) { clear.yes++; if (c.predictedState === 'fits') clear.saidYes++; } else if (c.actualClearanceCm <= -10) { clear.no++; if (c.predictedState === 'no') clear.saidNo++; }
        const band = clearanceBand(c.actualClearanceCm);
        const b = byClearance[band] || (byClearance[band] = { total: 0, fits: 0, falsePositives: 0 });
        b.total++;
        if (c.predictedState === 'fits') b.fits++;
        if (c.actualClearanceCm < 0) {
          negTotal++;
          if (c.predictedState === 'fits') { b.falsePositives++; falsePositives++; }
        }
      }
    }

    const repeatGroups = Math.max(...AXES.map(a => repeat[a].groups), 0);
    const worstWallP95 = Math.max(errors.length.p95 ?? 0, errors.width.p95 ?? 0);
    const whole = new Map(); for (const t of completed) whole.set(t.roomId, (whole.get(t.roomId) || 0) + 1);
    const again = [...whole.values()].filter(n => n >= MIN_REPEATS).length, just = byClearance['-5_to_0cm']?.total || 0, close = byClearance['0_to_3cm']?.total || 0;
    const missing = [
      wrong.length && `lines that are not complete real measurements: ${wrong.length} of ${all.length}`,
      unreadable && `lines without device or method: ${unreadable}`,
      !SOURCE[method] && `no error limit for the method "${method}"`,
      !(completed.length >= MIN_DECIDED * list.length && completed.length) && `scans that gave a room: ${completed.length} of ${list.length}`,
      whole.size < MIN_ROOMS_FOR_QUAL && `rooms with all five lengths measured: ${whole.size} of ${MIN_ROOMS_FOR_QUAL}`,
      again < MIN_REPEAT_GROUPS && `rooms measured completely at least ${MIN_REPEATS} times: ${again} of ${MIN_REPEAT_GROUPS}`,
      ...AXES.filter(a => !(errors[a].p95OfLimit <= 1) || errors[a].p95OfLimit === null).map(a => errors[a].n ? `${a}: p95 error ${errors[a].p95} cm is above the limit of this method` : `${a}: never measured`),
      negTotal < MIN_NEGATIVE && `checks of pieces that truly do not fit: ${negTotal} of ${MIN_NEGATIVE}`,
      just < MIN_NEAR && `of them too large by less than 5 cm: ${just} of ${MIN_NEAR}`,
      close < MIN_NEAR && `checks that fit by less than 3 cm: ${close} of ${MIN_NEAR}`,
      clear.yes < MIN_CLEAR && `checks with 10 cm or more to spare: ${clear.yes} of ${MIN_CLEAR}`,
      clear.no < MIN_CLEAR && `checks of pieces 10 cm or more too large: ${clear.no} of ${MIN_CLEAR}`,
      clear.yes && clear.saidYes < MIN_DECIDED * clear.yes && `clear cases answered "fits": ${clear.saidYes} of ${clear.yes}`,
      clear.no && clear.saidNo < MIN_DECIDED * clear.no && `clear cases answered "no": ${clear.saidNo} of ${clear.no}`,
      falseNo > 0 && `wrong "no": ${falseNo}`,
      falsePositives > 0 && `wrong "fits": ${falsePositives}`
    ].filter(Boolean), qualified = !missing.length;

    report[key] = {
      lines: all.length,
      rejected: wrong,
      trials: list.length,
      coverage: list.length ? Math.round(completed.length / list.length * 1000) / 1000 : 0,
      rooms: rooms.size,
      repeatGroups,
      abstentionRate: list.length ? Math.round(abstained / list.length * 1000) / 1000 : 0,
      errorsCm: errors,
      repeatabilityCm: repeat,
      falsePositiveFits: {
        negativeClearanceChecks: negTotal,
        count: falsePositives,
        rate: negTotal ? Math.round(falsePositives / negTotal * 10000) / 10000 : null,
        /* none wrong out of n: the true rate may still be as high as this (95 % confidence) */
        upTo: negTotal && !falsePositives ? Math.round((1 - 0.05 ** (1 / negTotal)) * 1000) / 1000 : null,
        byClearanceBand: byClearance
      },
      decisions: { checks, unsure: open, unsureRate: checks ? Math.round(open / checks * 1000) / 1000 : null, falseNo, clear },
      recommendedMarginCm: worstWallP95 > 0 ? Math.ceil(worstWallP95) : null,
      status: qualified ? 'QUALIFIED' : 'UNVERIFIED',
      missing
    };
  }
  return report;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node test/benchmark-eval.mjs <trials.jsonl>');
    process.exit(1);
  }
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const trials = lines.map((l, i) => { try { return JSON.parse(l); } catch (e) { throw new Error(`Invalid JSON on line ${i + 1}: ${e.message}`); } });
  console.log(JSON.stringify(evaluateTrials(trials), null, 2));
}

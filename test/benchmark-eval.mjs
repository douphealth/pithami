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
  const buckets = new Map();
  for (const tr of trials) {
    if (!tr || typeof tr !== 'object' || !tr.deviceClass || !tr.method) continue;
    const key = `${tr.deviceClass}::${tr.method}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(tr);
  }

  const report = {};
  for (const [key, list] of buckets.entries()) {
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
          if (SOURCE[list[0].method]) shares.push(Math.abs(mv - tv) / off(mv, SOURCE[list[0].method]));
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
        p95: percentile(absErrs, 95),
        p95OfLimit: percentile(shares, 95) // above 1: larger than the app allows for
      };
      const multi = [...byRoom.values()].filter(v => v.length >= 2);
      repeat[axis] = { groups: multi.length, sdCm: repeatabilitySd(multi) };
    }

    const byClearance = {};
    let negTotal = 0, falsePositives = 0;
    for (const tr of completed) {
      for (const c of Array.isArray(tr.verdictChecks) ? tr.verdictChecks : []) {
        if (typeof c.actualClearanceCm !== 'number' || !Number.isFinite(c.actualClearanceCm)) continue;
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
    const whole = new Map(), number = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
    for (const t of completed) if (t.roomId && AXES.every(a => number(t.truth?.[a]) && number(t.measured?.[a]))) whole.set(t.roomId, (whole.get(t.roomId) || 0) + 1);
    const again = [...whole.values()].filter(n => n >= MIN_REPEATS).length, just = byClearance['-5_to_0cm']?.total || 0, close = byClearance['0_to_3cm']?.total || 0;
    const missing = [
      list.some(t => t.synthetic === true) && 'synthetic trials are not evidence',
      !SOURCE[list[0].method] && `no error limit for the method "${list[0].method}"`,
      whole.size < MIN_ROOMS_FOR_QUAL && `rooms with all five lengths measured: ${whole.size} of ${MIN_ROOMS_FOR_QUAL}`,
      again < MIN_REPEAT_GROUPS && `rooms measured completely at least ${MIN_REPEATS} times: ${again} of ${MIN_REPEAT_GROUPS}`,
      ...AXES.filter(a => !(errors[a].p95OfLimit <= 1) || errors[a].p95OfLimit === null).map(a => errors[a].n ? `${a}: p95 error ${errors[a].p95} cm is above the limit of this method` : `${a}: never measured`),
      negTotal < MIN_NEGATIVE && `checks of pieces that truly do not fit: ${negTotal} of ${MIN_NEGATIVE}`,
      just < MIN_NEAR && `of them too large by less than 5 cm: ${just} of ${MIN_NEAR}`,
      close < MIN_NEAR && `checks that fit by less than 3 cm: ${close} of ${MIN_NEAR}`,
      falsePositives > 0 && `wrong "fits": ${falsePositives}`
    ].filter(Boolean), qualified = !missing.length;

    report[key] = {
      trials: list.length,
      rooms: rooms.size,
      repeatGroups,
      abstentionRate: list.length ? Math.round(abstained / list.length * 1000) / 1000 : 0,
      errorsCm: errors,
      repeatabilityCm: repeat,
      falsePositiveFits: {
        negativeClearanceChecks: negTotal,
        count: falsePositives,
        rate: negTotal ? Math.round(falsePositives / negTotal * 10000) / 10000 : null,
        byClearanceBand: byClearance
      },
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

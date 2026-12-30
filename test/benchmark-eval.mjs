/* Deterministic empirical benchmark evaluator for P0.5 physical-device room scans.
   Reads JSONL trials (see docs/BENCHMARK-PROTOCOL.md), computes repeatability SD, p50/p90/p95 errors
   for length/width/height/doorW/doorH, abstention rate, and false-positive 'fits' rate by device/method
   and actual clearance band. Never claims qualification without meeting real-sample minimums. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const AXES = ['length', 'width', 'height', 'doorW', 'doorH'];
const MIN_ROOMS_FOR_QUAL = 12;
const MIN_REPEAT_GROUPS = 4;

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
      const absErrs = [];
      const byRoom = new Map();
      for (const tr of completed) {
        const tv = tr.truth?.[axis], mv = tr.measured?.[axis];
        if (typeof tv === 'number' && Number.isFinite(tv) && typeof mv === 'number' && Number.isFinite(mv)) {
          absErrs.push(Math.abs(mv - tv));
          if (tr.roomId) {
            if (!byRoom.has(tr.roomId)) byRoom.set(tr.roomId, []);
            byRoom.get(tr.roomId).push(mv);
          }
        }
      }
      absErrs.sort((a, b) => a - b);
      errors[axis] = {
        n: absErrs.length,
        p50: percentile(absErrs, 50),
        p90: percentile(absErrs, 90),
        p95: percentile(absErrs, 95)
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
    const qualified = rooms.size >= MIN_ROOMS_FOR_QUAL && repeatGroups >= MIN_REPEAT_GROUPS && falsePositives === 0 && !list.some(t => t.synthetic === true);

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
      status: qualified ? 'QUALIFIED' : 'UNVERIFIED'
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

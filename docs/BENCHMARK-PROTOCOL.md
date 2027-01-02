# Pithami Physical-Device Capture Benchmark Protocol (P0.5)

> **Status:** Protocol and evaluator ready (`test/benchmark-eval.mjs`). Physical device measurements across real rooms are **UNVERIFIED** until collected on real hardware and evaluated. Do not claim real-phone accuracy from synthetic benchmarks or chosen planning margins.

## 1. Required Device Classes

| Class | Example hardware | Capture route in `site/js/screens/capture.js` | Expected metric scale source |
|---|---|---|---|
| `ios_lidar_companion` | iPhone Pro / iPad Pro (LiDAR) running `native/ios` | `lidar` (`RoomPlan` via `webkit.messageHandlers.pithamiScan`) | Native LiDAR / RoomPlan metric world |
| `ios_safari_nonlidar` | Non-LiDAR iPhone or iPhone in Safari | `round` (multi-view guided scan) | Proportions only until 1 known reference (`got.js`) |
| `android_webxr` | ARCore-capable Android Chrome (`immersive-ar` + `camera-access`, depth where supported) | `track` (`screens/scan.js` metric tracking) | WebXR pose + optional depth |
| `android_unsupported` | Non-ARCore Android or WebXR-disabled browser | `round` or `photo` | Proportions / photo fallback + known reference |

## 2. Room & Environment Matrix

Minimum qualification matrix per device class: **≥ 12 distinct real rooms** (≥ 3 repeated trials per room on at least 4 rooms for repeatability):
- **Shapes:** rectangular (small < 8 m², medium 10–18 m², large > 20 m²), L-shaped / recessed, narrow corridor/hallway.
- **Lighting:** daylight, warm evening artificial light, dim/high-contrast backlit window.
- **Occlusion:** furnished walls (sofa/wardrobe blocking baseboard corners), open vs closed doors, bare walls.

## 3. Ground Truth & Trial Recording

1. Independently measure clear length, width, ceiling height, and clear door width/height with a Class II steel tape or calibrated laser distance meter (±0.2 cm).
2. Run each capture end-to-end without tape first (record whether the app abstained or requested an extra sweep/reference).
3. Test lifecycle transitions on each device class:
   - First-run camera permission grant and denial recovery.
   - App background/resume mid-scan.
   - Second consecutive capture in the same session.
   - Save room → reload → open report/PDF with provenance intact.
4. Append one JSON object per trial to a `.jsonl` file:

```json
{
  "trialId": "room01-lidar-1",
  "roomId": "room01",
  "deviceClass": "ios_lidar_companion",
  "deviceModel": "iPhone16,1",
  "synthetic": false,
  "truthTool": "class2_tape",
  "measuredAt": "2027-01-10T11:30:00Z",
  "method": "lidar",
  "shape": "rect",
  "lighting": "daylight",
  "occlusion": "furnished",
  "abstained": false,
  "truth": { "length": 412.0, "width": 328.5, "height": 268.0, "doorW": 82.0, "doorH": 203.0 },
  "measured": { "length": 414.0, "width": 326.0, "height": 266.0, "doorW": 83.0, "doorH": 201.0 },
  "verdictChecks": [
    { "actualClearanceCm": -1.5, "predictedState": "tight" },
    { "actualClearanceCm": 8.0, "predictedState": "fits" }
  ]
}
```

Every line must be whole. `synthetic` is `false`, `truthTool` is `class2_tape` or `laser`, each `trialId` is used once, all five true lengths are there (also when the app gave up), and every check carries what the app really answered: `fits`, `tight`, `unsure` or `no`. A line with anything missing is listed under `rejected`, counts for nothing, and keeps the method `UNVERIFIED`.

The ceiling height is the clear height at the lowest place, under a beam or a lowered part.

## 4. Evaluating Results & Grounding Confidence Policy

Run:

```bash
node test/benchmark-eval.mjs path/to/trials.jsonl
```

The evaluator reports per `(deviceClass, method)`:
- Sample counts (`trials`, `rooms`, `repeatGroups`), abstention rate.
- Absolute error `p50`, `p90`, `p95` (cm) for `length`, `width`, `height`, `doorW`, `doorH`.
- Repeatability standard deviation (cm) across repeated trials of the same room.
- False-positive `"fits"` rate (`predictedState === 'fits'` when `actualClearanceCm < 0`) stratified by clearance band.
- Recommended empirical planning margins (`ceil(p95)` floored at existing safety bounds) and explicit qualification status, with `missing` listing every rule that is not met.

`QUALIFIED` needs all of these for that device class and method. Anything less is `UNVERIFIED`:
- At least 12 real rooms with a completed trial in which all five lengths have both a true and a measured value.
- At least 4 of those rooms measured completely 3 times or more.
- For each of the five lengths, the 95th percentile of the error stays within the doubt the app itself adds for that source (`off()` in `site/js/sure.js`: for example LiDAR 2 cm or 1 %, tracking and a photo with one known length 4 cm or 5 %, whichever is larger).
- At least 30 `verdictChecks` of pieces that truly do not fit, 10 of them too large by less than 5 cm, plus 10 that fit by less than 3 cm.
- At least 10 checks with 10 cm or more to spare and 10 of pieces 10 cm or more too large, and a clear answer in 80 % of each. At least 80 % of the scans gave a room. An app that always says "not enough evidence" is never wrong, and proves nothing.
- No wrong `"fits"`, no wrong `"no"`, no incomplete line.

The 95th percentile is the next measured error at or above it, never a value between two. `falsePositiveFits.upTo` says how high the true rate of wrong answers may still be: with none wrong out of 30 it is about 10 %.

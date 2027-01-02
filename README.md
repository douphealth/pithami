# Pithami

Check whether a piece of furniture fits a room. Try an example immediately, enter real dimensions, and continue in the 2D planner. Available in Greek and English with offline use after the shell is cached. Photos stay on the device.

- Live: https://pithami.pages.dev (Cloudflare Pages project `pithami`). A push to `main` goes live by itself once every check in `.github/workflows/ci.yml` has passed; the job `deploy-production` uploads `site/` with the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. `functions/` is not uploaded while payments are off
- **Rollback**. The release before version 10 is commit `08ae1d5b1bf47a87d696d300cbc07b537a7e113c`, version `pithami2-0c29d32b3f`. In Cloudflare Pages, select production deployment `f96ed163` and roll back. Revert the corresponding GitHub commit separately. Keep users' local storage intact: version 10 only adds fields to a saved room, and the older release ignores them.
- `site/`: the whole app, no build step. Publish this folder as it is, with its own `_headers`
- `test/`: the tests and the stamp tool
- `lab/`: the measuring bench, for work on the algorithm only
- `functions/`: the payment and counting endpoints for Cloudflare Pages. **Switched off**: `site/js/site.js` has `pay: false, count: false`, and without the settings of `docs/PAYMENTS.md` the server answers that it is closed
- `native/`: source of an iPhone companion for LiDAR scans. **Not built and not tested**, see `native/README.md`
- `docs/`: how to open payments (`PAYMENTS.md`) and counting (`COUNTING.md`)

## The first check

`/en/#quick` and `/el/#quick` open the trial directly, including for returning users. The default sofa and room are examples. A trial with the person's own sizes is kept on the phone (`pithami.trial`), so it is still there after a visit to the shop's page. Sizes may be typed in metres or centimetres (`4,20` becomes `420` in the box) or pasted as `218 x 88 x 85 cm`. Will it go through the door opens the way in with the same sizes. Continue in 2D creates a room without inferred openings and keeps prior rooms. Tap or drag to place, turn by 90°, or use the arrow keys for 1 cm adjustments. Shift moves 5 cm. The 3D view is a preview.

The quick check uses a rectangular empty floor. It reports total space left in each direction and checks height only when both heights are supplied; with one of them it says what is missing. Under 3 cm of total clearance on any checked axis is flagged as tight. Check access, doors, assembly and walking space separately. Other tools and guides are under Tools.

## How sure a measurement is

Every length keeps its value, its limits, where it came from (tape, typed, photo, camera, scan, usual size), when it was taken and whether somebody checked it (`js/sure.js`). These travel with the room when it is saved, shared or exported. The answer is one of four: it fits within the measured limits, it is tight, it does not fit, or there is not enough to tell. A gap that depends on an unmeasured length is never green. The app then asks for the one length that would change the answer.

- A ceiling nobody measured never makes a tight piece green. If the piece is taller than that ceiling, the answer stays "too tall", marked as an estimate.
- While a saved room is being worked out the screen says so. It no longer shows a green answer first.
- Passing every doorway is not the same as passing the whole way. The turns, landings and lifting space have to be confirmed by the person.

## How the phone finds the floor

Every way of measuring in the real room starts from the height of the floor (`js/ground.js`). Until version `pithami2-f951643bcc` only a surface that the phone had made out by its pattern was accepted. A plain floor in a dim, furnished room gives none, and the only way on was "Close". Now there are three ways, and always a way on:

1. **A surface the phone found**, looked for along three lines instead of one.
2. **The depth of the picture**, where the browser gives it. Level places are gathered in squares of 15 cm; the lowest layer that is wide enough is the floor. On 141 furnished rooms (SUN RGB-D) one single look was enough in 59 % of them, half within 0.8 cm and nine of ten within about 2 cm of the same floor in exact depth. The app looks many times.
3. **The phone itself.** After six seconds the person can stand the phone upright on the floor and tap "It touches". Taps in the air or in motion are refused.

If the phone does not know its place at all, "Measure without it" opens the way that needs no real room. The doubt of each way (1, 3 and 1.6 cm) goes into the margins that are shown. Tests: `test/aim-app.mjs full deep blind full2`, `test/ar-full.mjs`, `test/scan-floor.mjs`, `lab/floor-depth.mjs`. They use a made-up phone, not a real one.

## Corners at the floor or at the ceiling

Measuring with the phone in the hand (`js/aim.js`, `js/aim-geo.js`) used to need every corner at the floor. In a furnished room most of them stand behind something. Now each corner, and each spot on a wall, may be aimed at where it can be seen: at the floor or straight above it at the ceiling. If no floor was aimed at by the end, the app asks for one single spot, because that tells how high the ceiling is. If there is none in sight, one wall by tape does the same. Aiming at both ends of one corner is no new corner; it gives the height.

Worked out on 1,500 made-up rooms with a made-up phone (`node test/aim-sim.mjs 1500 "U "`), error of a wall in cm, middle and nine of ten:

| Aimed at | Middle | 9 of 10 |
|---|---|---|
| all corners at the floor | 2.7 | 7.5 |
| half of them at the ceiling | 2.9 | 9.2 |
| all at the ceiling, one spot at the floor | 3.5 | 10.3 |
| all at the ceiling, no floor, longest wall by tape | 1.1 | 3.4 |

The phone also no longer waits nine seconds for walls it cannot find: if none was found while the floor was looked for, the corners come at once.

The scan now draws two more readings of the room, each without every second picture of the lower row, and keeps the one that all pictures agree with best. On 29 turns in four panorama rooms the share of the floor that fits rose from 0.79 to 0.86; a hotel room with a large mirror from 0.50 to 0.80. These are made-up phones and pictures, not measured homes. Tests: `test/aim-app.mjs high`, `test/aim-maths.mjs`.

## Scan my room

`#capture` picks the best way for the device. In a browser that is the guided camera or photo way, which needs one known length at the end. No browser can read the LiDAR sensor, and the page says so. It opens a scan file (Apple RoomPlan JSON), and walls the scan did not see are named instead of filled in. Margins for scanned lengths (3, 6 or 12 cm) are chosen by this app and are not Apple's.

## Comparison and report

`#compare` puts real products into the room: sizes, cartons, source page and the day it was read are in `js/products.js`. Only facts are kept, no pictures or texts of the maker, no prices and no stock. The report (`js/report.js`) is made on the device and lists every piece and every obstacle.

## Experimental photo estimates

Uncached recognition downloads require consent. Before a photo estimate is accepted, check all four projected corners. If no wall boundaries are available, enter dimensions or adjust the outline first.

1. **First look, a few seconds.** Three small nets run on the device: names of surfaces (PP-MobileSeg), distances (Depth Anything V2 Metric Indoor Small), furniture (D-FINE S). About 42 MB, fetched once after consent.
2. **Room.** `js/scan-photo.js`, `js/scan-walls.js` and `js/scale.js` find the floor, the ceiling, the walls and the corners as planes that must agree with each other, with the lines in the photo and with gravity. One typed length corrects the size of everything.
3. **Second look, optional.** On the result page the app offers a larger distance net, Depth Anything 3 Metric Large (Apache 2.0), rounded to 4 bits: 27 parts `site/see/big-*.bin`, 187 MB, fetched once after a tap and kept in the store `big-pithami-1`. `js/big-worker.js` runs it in nine steps on the processor. The new room replaces the first one only if nothing was changed by hand.

Middle error of the walls with nothing known but the photo, against rooms with true distances:

| Photos | First look | Second look |
|---|---|---|
| NYU, 19 rooms | 6.4 % | 2.1 % |
| SUN RGB-D, 69 rooms with reliable camera values | 10.0 % | 4.2 % |
| SUN RGB-D, all 122 rooms | 13.6 % | 7.2 % |

Nine of ten walls are within 10.4 % (NYU) and 17.3 % (SUN, 69 rooms) after the second look. Sizes of furniture stay about 10 % off. Walls that are hidden in the photo are guesses. Verify with a tape before buying. The second look has not been tried on a real phone by the author of this change.

## After a change

Use Node 22.12 or newer.

```sh
node test/stamp.mjs     # writes the version and the file hashes into sw.js and the three first pages
npm test                # checks the stamp, room fit, limits, openings, delivery, share links, scan files, payments with a pretend Stripe and the static pages
npm run test:mobile     # small phones: the first check from typing to the door, and every screen in both languages without raw words
npm run test:new        # version 10 in a real Chrome: waiting state, four answers, scan, comparison, report, offline, keyboard
npm run test:regressions # faults that were once there: snapping to a wall, a deleted photo that came back, the first picture that jumped, 3D without internet after an update, rooms that were lost or doubled, and wrong answers about doors, packs and products
node test/serve.mjs     # http://127.0.0.1:8886
```

Without the stamp, phones keep the old version. The page texts are edited in `site/` directly; `test/site-pages.mjs` and `test/shell.html` made the pages of the version of 27 December and are no longer used. The first screen stands in the three first pages exactly as `site/js/screens/trial.js` draws it, so that nothing jumps when the app is ready: whoever changes a word or a button there changes it in the pages too (`test:regressions` compares them). Never let the service worker wait for a page to reload inside its `activate` event: the page waits for the worker and both stand still.

- Browser tests: `test/*-app.mjs`. Each says at its top how it is started; they need Chrome, and some need tools whose place is given with `CDP` or `PUPPETEER`.
- `test/pi9-look.mjs` walks through both measurements in a real Chrome, `test/pi9-offline.mjs` does both without internet.
- Installing: `/#install` opens the right steps for the visitor's browser (`site/js/install.js`), or the browser's own question. The pictures of that question are `site/shots/`; they are not part of the offline set.
- The picture, the play area and the parts below the first screen are written by `test/landing.mjs` into the three first pages, in Greek and English from one source; `test/landing-facts.mjs` works out its claims again with the engine of the app. The styles are `site/land.css`, the pictures `site/pic/` (made for this app in Blender, no stock photos).
- Install test dependencies with `npm ci`. Set `CHROME` to a Chrome executable or use Playwright's installed Chromium. Run `npm run test:quick`, `npm run test:routes`, `npm run test:browser`, `npm run test:upgrade:live` (from version `pithami2-0c29d32b3f`) and `npm run test:upgrade:v9`. The latter reads the pinned commit from Git or its extracted site directory via `PITHAMI_BASE`. The earlier `test:upgrade` still targets deployment `ff9640a9`.
- `test/big-pack.mjs` makes the 27 parts from the published net.
- Checked on 29 December against the live version, each with its own server: some checks of `app` (19), `start-app` (9), `page-app` (2), `got-app`, `move-home` and `way-app` (1 each) fail in the same places on both. Most look for buttons that the current first page no longer has. `snap-app` needs photos that are not in this repository, so it says nothing about either version. In `move-home` the check `one room` also reports files that were still loading when it left the page. The delivery checks in `way-app` were changed on purpose: a door or lift nobody measured now gives a question, not an answer.
- Known on 28 December: some checks in `page-app`, `look-app`, `start-app` and `app` fail on parts of the screens that version 9 did not change. The same checks of `page-app`, `look-app` and `start-app` fail in version 8.

## Way back

Every earlier version stays in Cloudflare Pages: open the deployment and choose **Roll back**.

| Version | Deployment | Stamp |
|---|---|---|
| 10 before snapping and photo deletion were put right | `beba88c7` | `pithami2-3c297dd33d` |
| 10 before the corners at the ceiling | `d8652663` | `pithami2-15933866ee` |
| 10 before the new search for the floor | `a542dec6` | `pithami2-f951643bcc` |
| 9 with the quick check, live before 10 | `f96ed163` | `pithami2-0c29d32b3f` |
| 9 | `76f96342` | `pithami2-4e7cf68319` |
| 8 | `7660b002` | `pithami2-bb1a9272f3` |
| 27 December, room fit and delivery | `0f601d53` | `pithami2-2d6d6cee34` |
| 7 | `ff9640a9` | `pithami2-20ebfdf683` |

`test/production-ff9640a9.json` lists the files of version 7. Do not clear browser storage: rooms, the first nets (`brain-pithami-1`) and the large net (`big-pithami-1`) live there, apart from the app itself.

## Not tested

No real iPhone, Android phone or measured room was used by the author for version 10 for the new search for the floor or for the corners at the ceiling. Payments were tested only against a pretend Stripe, not in Stripe's test mode. The iPhone companion needs a Mac to build.

## What results mean

- Room fit uses the assembled item, mounting height and ceiling. A small positive gap can still be tight. A search in a furnished or irregular room is bounded, so no proposed position is not a proof that none exists.
- Delivery tests each entered carton at every obstacle, with 3 cm per side by default. Check the turns, landings and lifting space between obstacles before ordering.
- Camera and photo results are estimates, also after the second look.

The licences of the nets and of the engine are in `site/see/LICENSE.txt`. `tests/`, `tools/` and `NOTES.md` belong to the first app of 24 December and do not run against the current one.

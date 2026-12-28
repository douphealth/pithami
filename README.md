# Pithami

Check whether a piece of furniture fits a room. Try an example immediately, enter real dimensions, and continue in the 2D planner. Available in Greek and English with offline use after the shell is cached. Photos stay on the device.

- Live: https://pithami.pages.dev (Cloudflare Pages project `pithami`, direct upload; this repository is not connected to it, so a push does not change the live site)
- **Rollback**. The pre-change release is Pithami 9, commit `a83fe45d78c2fa1642f2520bdf6eae01c57a496e`, version `pithami2-4e7cf68319`. In Cloudflare Pages, select production deployment `76f96342` and roll back. Revert the corresponding GitHub merge separately. Keep users' local storage intact.
- `site/`: the whole app, no build step. Publish this folder as it is, with its own `_headers`
- `test/`: the tests and the stamp tool
- `lab/`: the measuring bench, for work on the algorithm only

## The first check

`/en/#quick` and `/el/#quick` open the trial directly, including for returning users. The default sofa and room are examples. A trial stays in memory. Continue in 2D creates a room without inferred openings and keeps prior rooms. Tap or drag to place, turn by 90°, or use the arrow keys for 1 cm adjustments. Shift moves 5 cm. The 3D view is a preview.

The quick check uses a rectangular empty floor. It reports total space left in each direction and checks height only when both heights are supplied. Under 3 cm of total clearance on any checked axis is flagged as tight. Check access, doors, assembly and walking space separately. Other tools and guides are under Tools.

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
npm test                # checks the stamp, room fit, openings, delivery, share links and the static pages
node test/serve.mjs     # http://127.0.0.1:8886
```

Without the stamp, phones keep the old version. The page texts are edited in `site/` directly; `test/site-pages.mjs` and `test/shell.html` made the pages of the version of 27 December and are no longer used. Never let the service worker wait for a page to reload inside its `activate` event: the page waits for the worker and both stand still.

- Browser tests: `test/*-app.mjs`. Each says at its top how it is started; they need Chrome, and some need tools whose place is given with `CDP` or `PUPPETEER`.
- `test/pi9-look.mjs` walks through both measurements in a real Chrome, `test/pi9-offline.mjs` does both without internet.
- Install test dependencies with `npm ci`. Set `CHROME` to a Chrome executable or use Playwright's installed Chromium. Run `npm run test:quick`, `npm run test:routes`, `npm run test:browser` and `npm run test:upgrade:v9`. The latter reads the pinned commit from Git or its extracted site directory via `PITHAMI_BASE`. The earlier `test:upgrade` still targets deployment `ff9640a9`.
- `test/big-pack.mjs` makes the 27 parts from the published net.
- Known on 28 December: some checks in `page-app`, `look-app`, `start-app` and `app` fail on parts of the screens that version 9 did not change. The same checks of `page-app`, `look-app` and `start-app` fail in version 8.

## Way back

Every earlier version stays in Cloudflare Pages: open the deployment and choose **Roll back**.

| Version | Deployment | Stamp |
|---|---|---|
| 9, live | `76f96342` | `pithami2-4e7cf68319` |
| 8 | `7660b002` | `pithami2-bb1a9272f3` |
| 27 December, room fit and delivery | `0f601d53` | `pithami2-2d6d6cee34` |
| 7 | `ff9640a9` | `pithami2-20ebfdf683` |

`test/production-ff9640a9.json` lists the files of version 7. Do not clear browser storage: rooms, the first nets (`brain-pithami-1`) and the large net (`big-pithami-1`) live there, apart from the app itself.

## What results mean

- Room fit uses the assembled item, mounting height and ceiling. A small positive gap can still be tight. A search in a furnished or irregular room is bounded, so no proposed position is not a proof that none exists.
- Delivery tests each entered carton at every obstacle, with 3 cm per side by default. Check the turns, landings and lifting space between obstacles before ordering.
- Camera and photo results are estimates, also after the second look.

The licences of the nets and of the engine are in `site/see/LICENSE.txt`. `tests/`, `tools/` and `NOTES.md` belong to the first app of 24 December and do not run against the current one.

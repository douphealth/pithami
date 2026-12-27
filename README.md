# Pithami

Check a room, plan furniture in 2D and 3D, and screen a delivery. The static site runs on [Cloudflare Pages](https://pithami.pages.dev/). It is deployed by direct upload. The Git branch alone does not establish what is live.

## Recovery and rollback

On 27 December 2026 the production deployment was [ff9640a9](https://ff9640a9.pithami.pages.dev/), version `pithami2-20ebfdf683`. Its worker listed 177 offline assets. The older main commit `dda121f` listed 93. The [backup branch](https://github.com/douphealth/pithami/tree/backup/production-20ebfdf683) at `d1ef4a1` contains all 197 publicly served files, including both recognition stacks, the GPU and CPU runtime modules and licenses. Their SHA-256 digests are recorded in [the production inventory](test/production-ff9640a9.json). The non-public `_headers` file was reconstructed from response headers and checked against the dashboard. No account tokens or user photos are needed.

For a production rollback use the **Roll back** action on the verified deployment in the Pithami project. If it is unavailable, check out `d1ef4a1d149fbaf0aa918a96b3c3dbea44475757` in a separate worktree and upload that checkout's `site/` without restamping it. Do not clear browser storage. The new worker only removes previous shell generations after a complete installation. User rooms and model caches live separately.

## Run and verify

Use Node 22.12 or newer, Python 3.10+ and curl. Production has no npm runtime dependency. The browser test requires Playwright and a Chromium executable. Set CHROME to use an installed Chromium.

```sh
npm ci
npx playwright install chromium
npm test
npm run test:browser
npm run test:routes
npm run test:upgrade
node test/serve.mjs
```

Open [the English planner](http://127.0.0.1:8886/en/) or [the Greek planner](http://127.0.0.1:8886/el/). After changing the app, run `npm run stamp` before testing. Edit `test/site-pages.mjs` and `test/shell.html` to change generated pages. Commit the generated HTML, sitemap and service worker together. The stamp tool also verifies the hashes of all eleven on-demand payloads.

The browser suite uses its own loopback server and generated image fixtures. It tests a phone-sized touch viewport, desktop, screen-reader status text, room editing, cartons, photo recognition failure, consent, real model loading, PDF pagination, offline WebGL and a corrupt update followed by a valid one. It does not evaluate physical sensor accuracy or a screen reader's speech output.

The routes test follows the keyboard-accessible link on every Greek and English guide at mobile and desktop widths. It checks the destination, headings, language, announcements, duplicate identifiers and page width. The upgrade test starts with all 197 verified assets from commit `d1ef4a1`, saves a room in the old app and activates the candidate through the old update prompt. It then verifies the saved room and door in a fresh offline tab. Run it from a full clone or point `PITHAMI_BASE` at the backup's `site/` directory. A mismatched backup stops the test before any script is served.

Additional geometry checks run from the project root.

```sh
node test/engine-fit.mjs 120
node test/engine-trust.mjs 45
node test/engine-layouts.mjs 14
node test/way-path.mjs 50
node test/pieces.mjs
node test/way-materials.mjs
node test/start-units.mjs
```

The older `tests/` directory and `NOTES.md` describe the first application. Its flow, layout and measurement scripts depend on modules retired before this recovery. The current suites live in `test/`.

## Preview

Run `python3 test/preview.py` to build a reproducible ZIP in `dist/`. It contains the site at the archive root and adds a preview-only noindex header. Use a new **Preview** name in Pages. Never upload that preview ZIP to production. Verify the served files with `python3 test/verify-deployment.py` followed by the actual preview origin as its argument. With no argument this checks the original immutable production deployment. For an approved release use the tested commit's original `site/` including its own headers. Confirm language paths, offline reload and saved rooms before promoting any future changes.

## What results mean

- Room fit uses the assembled item, mounting height and ceiling. A small positive gap can still be tight. Clearance allows 3 cm vertically plus 2 cm when height is uncertain. A diagonal placement is checked against the room and other solids. Search in furnished or irregular rooms is bounded, so absence of a proposed position is not a mathematical impossibility proof.
- Delivery tests each entered carton at every obstacle. With no cartons the assembled piece is used. The default margin is 3 cm per side, with a separate adjustable uncertainty allowance. Different successful poses may be incompatible across a route. Check the intervening turns, landings, lifting space and actual outer dimensions before ordering.
- Camera and photo results are estimates. Check all four corners for a single photo. When the wall is unknown, adjust the outline or enter measurements. Photos stay on the device. Initial recognition needs consent and about 42 MB for the standard engine. The older furniture-only detector has its own optional 6.5 MB download.
- A saved or shared room keeps its dimensional confidence. Shipping carton details belong to the local delivery checklist. Include the shopping PDF when sharing a full delivery assessment.

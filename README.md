# Pithami

"What fits in my room?": measure a room, tap the furniture you have, and the app says whether it fits, where to pass, and which layout works better. Greek and English, made for a phone, works offline after the first visit. Nothing leaves the phone.

- Live: https://pithami.pages.dev (Cloudflare Pages project `pithami`, uploaded by hand; this repository is not connected to it)
- `site/`: the whole app, no build step
- `test/`: start `node test/serve.mjs`, then `node test/app.mjs [part of a test's name]`; needs Chrome

After any change in `site/` run `node test/stamp.mjs` first. It writes the version and the file hashes into `sw.js`; without it, phones keep the old version.

Never let the service worker wait for a page to reload inside its `activate` event: the page waits for the worker and both stand still.

## Room measurement update

See [the Greek preview and field check guide](START-HERE.md). The release ID comes from the version meta tag in the site entry page.

The base is the public Direct Upload build `pithami2-302450e448` of 26 December 2026. The older GitHub main branch lacked the camera and photo modules. The restored baseline uses the published app files and the observed response headers. Cloudflare account settings are outside this repository.

### Verification

Run the following checks with Node 24. Use `CHROME` to specify the Chrome executable on platforms other than Windows. Start `node test/serve.mjs` separately for the browser checks. Set `PITHAMI` to the server origin with a trailing slash if testing another local port.

- `node tools/preview.mjs --check` checks the offline release and the on-demand ML files.
- `node test/room-metrics.mjs` checks geometry, conflicting references, independent ray and cuboid calculations, mobile poses and known/corrupt model data.
- `node test/room-sensors.mjs` simulates sensor readings and camera refusal. No physical camera is required.
- `node test/room-ui.mjs` covers the Greek phone and English desktop workflows from blank-photo rejection through object review, recalibration, persistence and position edits.
- `node test/start-units.mjs` and `node test/app.mjs` exercise existing unit, layout, storage, navigation and offline behaviour.

The scan fixture uses a 420 × 340 × 270 cm box, 24 labelled ideal views for each of three lens heights, no depth net and no sensor noise. This only tests the solver. Three external interior images were used for local smoke tests. Their true dimensions were unavailable and the photos are not distributed. Camera tracking and motion drift still need validation on physical phones.

The measurement flow processes pixels locally. A resumable draft can store a working photo in the browser. The saved plan stores objects, approximate colours and dimensions. It does not embed room photos. The app downloads the existing recognition models on demand. Keep their verified hashes in `site/js/model-integrity.js` in sync when replacing an asset.

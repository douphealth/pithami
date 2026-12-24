# Pithami

"What fits in my room?": measure a room, tap the furniture you have, and the app says whether it fits, where to pass, and which layout works better. Greek and English, made for a phone, works offline after the first visit. Nothing leaves the phone.

- Live: https://pithami.pages.dev (Cloudflare Pages project `pithami`, uploaded by hand; this repository is not connected to it)
- `site/`: the whole app, no build step
- `test/`: start `node test/serve.mjs`, then `node test/app.mjs [part of a test's name]`; needs Chrome

After any change in `site/` run `node test/stamp.mjs` first. It writes the version and the file hashes into `sw.js`; without it, phones keep the old version.

Never let the service worker wait for a page to reload inside its `activate` event: the page waits for the worker and both stand still.

Version pithami2-175b41280e, 24 December 2026. The first app (before that day) is in the history of this repository.

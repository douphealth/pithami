# Pithami

Measure a room with the camera, photos or a tape measure, see it as a plan and in 3D, and get up to three better layouts for the furniture you have. Greek and English. Nothing leaves the visitor's device.

Live: https://pithami.pages.dev

- `site/` is exactly what is live. Plain HTML, CSS and JavaScript, no build step.
- `tests/`: checks of the measuring, the layout and the steps. `tools/`: demo pictures.
- `NOTES.md`: how it works and what was checked.

## Publish

```
npx wrangler pages deploy site --project-name pithami --branch main
```

The page is not connected to this repo: a change here goes live only when that command is run, or after the Cloudflare Pages project is connected to it.

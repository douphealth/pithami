/* Keeps one complete set of files on the phone. A set is taken only if every file has exactly the expected fingerprint,
   and it is never mixed with another one. Both lists are written by test/stamp.mjs; do not edit them by hand. */
const V = 'pithami2-175b41280e';
const FILES = {
  'app.css': 'sha256-y4kPHaC1dmbzau9gWIo4oIYNWbqa9TiSSHZfCckCHGo=',
  'app.webmanifest': 'sha256-aOZ1k1xh3hQvyZEcFT6Z9N+gfkP32z9xf8AtTvB1QoU=',
  'extras.css': 'sha256-sOHn9Q7Cc3uC8udHT1xmagYENpqCHT9GNbOQmuGRg4A=',
  'icon-180.png': 'sha256-Adfza4ukITWookpI1Q2HNjzMrznZvO5YIQM4rB0Q55s=',
  'icon-192.png': 'sha256-iMVobTmjUFkcsj1dACHnY4fiFNAKfPDAMxaRGr1NJRw=',
  'icon-512.png': 'sha256-Zyn5WtbrZsDyvYrt7TFWbAtNConfArxNu9LvomRLirE=',
  'icon.svg': 'sha256-jmByTzdl9V6lpN6WBLDcBpnhXwwxAv7yvXF9nTyfHIY=',
  'js/app.js': 'sha256-XnAZIC8ipj15MxBZJv1xPt/nqIftO7Mlnm8DenSe6oQ=',
  'js/ar.js': 'sha256-Z01WU7E7++DaYJyWN7hSakkp3Q3kP031j7gnbLl/qQE=',
  'js/boot.js': 'sha256-BcXGzXspmw9Gbt4mSPixAq0WOS8+oVl9M5RlZgbfM50=',
  'js/catalog.js': 'sha256-vewihTiW4bcEVG8KubP7zacyCZLFQg90WfZgqQEQARU=',
  'js/core.js': 'sha256-1qAOUO3Fwjdq7LWedjBFZcops8SNS4nEEoQXToHVgWg=',
  'js/dom.js': 'sha256-IKMujVsHakqIyXPqf6hnRFRgnZtsk3p/fch1RowtuAM=',
  'js/draw.js': 'sha256-T/tpFQn3FmPCrlifcbD09FqoWlrEy4KCl6vQKkTyjDg=',
  'js/engine-worker.js': 'sha256-1MIr1obgPOhTxBq6pAB0BN5URh4ksL1SzFosx9DM9cw=',
  'js/engine.js': 'sha256-RNrM8+tUiCjWm/3frwOgAxt4Me930htqIOjilxxxfjM=',
  'js/film.js': 'sha256-lm1jc8xbWLXi4aYqGAfhq6sv+Ax4Dt4lTbp77wsPIOQ=',
  'js/fit.js': 'sha256-Z3HekIX+cxH+bSDqt7LmXNrLrAzdnVPv6CHTiAWpvSI=',
  'js/geom.js': 'sha256-LYx5dnzRkyDkvsjfrMZ1ZJk4sdgEwBQ+1RnAS9MHIxc=',
  'js/layouts.js': 'sha256-BuoZNad8vqNtHxyL1ocNS6KwPC698QrCnIGCykvVCxE=',
  'js/photo.js': 'sha256-Syp9DijDwHBN3YkbgRBIho022gWPBiVcJH46GLgImao=',
  'js/picture.js': 'sha256-1iHyotzFgeRRyXYiY27DbX1CxBoefHlbV/+AaS04vgk=',
  'js/plan.js': 'sha256-eOT8k/TL/80nHX4mL9OFgZYAxUr5+5x+pYzNrX91CEg=',
  'js/print.js': 'sha256-D5RPvewa8TCiiXayyr6Lgg2EoXi4ascqY/h5ZMCTgb0=',
  'js/screens/answer.js': 'sha256-4gufw/axZcRQxa8n6vU2+Zdm98dhKVc8se/DcI6HncE=',
  'js/screens/better.js': 'sha256-eHQF7cRgEi2E5A9TEehK9RHVmtzNWGAdALu2GP7xq3k=',
  'js/screens/extras.js': 'sha256-uxUbdGz8NtNoIre7a01p04ivmPIW3gde6d3wDCOHGdw=',
  'js/screens/home.js': 'sha256-UTMbQD+jR4jCKrOOvxteD9NgUcexTVAbsRAUB1MhamA=',
  'js/screens/menu.js': 'sha256-0eYnzoJ+qCJntL1YEd+knBG0afdwZvSUETtHnJN6nWE=',
  'js/screens/openings.js': 'sha256-EbW1Lrv9C8NoTXqUw3uiJ0nUGOW5swCztmspVG91jp8=',
  'js/screens/pick.js': 'sha256-estdsF8Qy/+VsaWTrPv9SvEqnD7+BXaMFaCiNTBGO/o=',
  'js/screens/rooms.js': 'sha256-PcEQt/bRs8kxImc4fbqA1UGpEGXNtetCkDtciD3cJqw=',
  'js/screens/shape.js': 'sha256-VGmbu5xVEoJyWOpUuHYu4mDoja3gDwIi126AWlnmX+U=',
  'js/screens/size.js': 'sha256-ft3qjESXFGvKhcGIaF3fvdsiQx8eDS1bM+C/XnFN2UA=',
  'js/screens/tape.js': 'sha256-LiYd8azs+JhsYzNLRfuRCckggTF+UelYDn450zi9t0Y=',
  'js/share-code.js': 'sha256-u8l1/DJCzLYeRVm1VE5CcqR4Cm8/Ts/VJF26rRFtzg4=',
  'js/store.js': 'sha256-9tUafgO/W4OuBQ8jHfKIanz+ECn2k40zaV2WpxdyY4U=',
  'js/taste.js': 'sha256-MtzL+Oau4RTmw+bGm2t6dp2b2DsbPVw9/jk9eWPj7QQ=',
  'js/three/base.js': 'sha256-1BlVPNeTnPewuD0QwPsbahjcH49zUwY2U89pEdCsy8s=',
  'js/three/flat.js': 'sha256-Vaj4ceI1AQT/5iFKx/mwrXqG2k9JfVQGMbH0dtujwkE=',
  'js/three/gl.js': 'sha256-OaQtydk2SIjLz3gdAGr4WbIFwp0x9tJfoyCCWuocCzs=',
  'js/three/index.js': 'sha256-V+LrKmfIrJTdR85zQaK+n4L3Nd548EDfwdyuPIOjfUw=',
  'js/three/mesh.js': 'sha256-4qRpyoLIi5d2qqRh+prNomT0Ou2+fP9VQUY051Nl8Ug=',
  'js/three/pixels.js': 'sha256-h6xhJ5W2nTIe1B4tZkYwiQDW3KjpEfvw6+dz6suMAE8=',
  'js/three/room.js': 'sha256-GPxH3/T292/wiCVZca6EPiA91UuW6CNjBxbjff1se24=',
  'js/three/shaders.js': 'sha256-ayru23AIsE/BRnkDXqB5lx6wjNE5ZufAITBS0s93qrM=',
  'js/three/shapes.js': 'sha256-A3aUPPgVcilwo6EeX23o2IFBWbZXCxPHeFAXLcL75rs=',
  'js/three/stage.js': 'sha256-9dTR1/A14Mo6mp7GNtgsD6C3QV+yln/3e1D5uHD5zxw=',
  'js/three/style.js': 'sha256-br9KTWtXOCLDsV5/ylJnDqATA79F/r+rpOxNAX/qjI8=',
  'js/three/usdz.js': 'sha256-3YYkltym4e95LKTsPYbwx6F09lTh+tkc6kT7JpwkH4s=',
  'js/walk.js': 'sha256-STMnflGIl1pZCY7QDpK42cjr3cw+TAgUKnl8KNrHMj0=',
  'js/words-extra.js': 'sha256-1NPGgmuSGE6CVKIaSH2nP8w+++1l+Qzc5a3aftf0XLs=',
  'js/words.js': 'sha256-JJ911uF7EpAZUtvPX6WYgDvKwWd0NudWOhcHbJUWiyw='
};
const first = () => caches.keys().then(k => k.some(n => n.startsWith('pithami-')));
addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V), page = await fetch(new Request('./', { cache: 'reload' })); if (!page.ok || !(await page.clone().text()).includes(V)) throw new Error('page is of another version');
  await Promise.all(Object.keys(FILES).map(async f => { const r = await fetch(new Request(f, { cache: 'reload', integrity: FILES[f] })); if (!r.ok) throw new Error(f); await c.put(f, r); })); await c.put('./', page); if (await first()) await self.skipWaiting(); // the first Pithami is replaced at once: its rooms are taken over
})().catch(async x => { await caches.delete(V); throw x; })));
addEventListener('activate', e => e.waitUntil((async () => {
  const old = await first(); for (const n of await caches.keys()) if (n.startsWith('pithami') && n !== V) await caches.delete(n); await self.clients.claim(); if (old) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => { }); /* never wait for it here: the new page waits for this step to end, and both would stand still */
})()));
addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; const base = new URL('./', location.href).pathname, f = u.pathname.slice(base.length), nav = e.request.mode === 'navigate' && (f === '' || f === 'index.html'); if (!nav && !FILES[f]) return;
  e.respondWith(caches.open(V).then(c => c.match(nav ? './' : f)).then(r => r || fetch(e.request)));
});

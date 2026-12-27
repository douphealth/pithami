// Works out the room "as it is" beside the page, so that the page stays quick: { id, views: [{ v, img: { data, w, h } }], draft, o } → { id, R } or { id, bad }
import { real } from './real.js';
addEventListener('message', e => {
  const { id, views, draft, o } = e.data; let R;
  try { R = real(views, draft, o); delete R.dbg; } catch (x) { postMessage({ id, bad: String(x && x.message || x) }); return; }
  const T = new Set([R.shell.tex.data.buffer, R.tex.data.buffer]); for (const t of R.things) for (const k of ['p', 't', 'c', 'i']) T.add(t[k].buffer); postMessage({ id, R }, [...T]);
});

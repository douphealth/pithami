/* A picture that is dropped onto the window or pasted goes to A.photoIn(file). start(A) once; loaded when the page is idle, only where there is a mouse. */
import { t } from './words.js';
import { $, h, say } from './dom.js';
import { css } from './move-kit.js';

const pic = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|avif|heic|heif)$/i.test(f.name || ''), files = d => !!d && [...(d.types || [])].includes('Files');
export function start(A) {
  let deep = 0; const show = on => { const o = $('#mv-drop'); if (on && !o) css().then(() => { if (deep > 0 && !$('#mv-drop')) document.body.append(h('div', { id: 'mv-drop' }, t('mv_drop'))); }); else if (!on && o) o.remove(); }, take = L => { const f = [...L].find(pic); if (f) A.photoIn(f); else if (L.length) say(t('mv_notPic')); };
  addEventListener('dragenter', e => { if (!A.photoIn || !files(e.dataTransfer)) return; e.preventDefault(); deep++; show(true); });
  addEventListener('dragover', e => { if (!A.photoIn || !files(e.dataTransfer)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  addEventListener('dragleave', e => { if (!files(e.dataTransfer)) return; deep = Math.max(0, deep - 1); if (!deep || !e.relatedTarget) { deep = 0; show(false); } });
  addEventListener('drop', e => { if (!A.photoIn || !files(e.dataTransfer)) return; e.preventDefault(); deep = 0; show(false); take(e.dataTransfer.files); });
  addEventListener('paste', e => { const L = e.clipboardData ? [...e.clipboardData.files].filter(pic) : []; if (!A.photoIn || !L.length) return; e.preventDefault(); A.photoIn(L[0]); });
}

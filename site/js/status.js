import { t, tallText } from './words.js';
import { headroom } from './clearance.js';
import { roomWorst, itemM, worst, provenance } from './sure.js';
import './words-sure.js';
/* one word for where the lengths of a room, or of a piece in it, come from: the least certain one speaks for all */
const SOFT = new Set(['guess', 'photo', 'cal', 'track', 'depth']), CAL = new Set(['cal', 'track', 'depth']), WORD = { lidar: 'su_s_lidar', tape: 'measured' };
export const estimatedRoom = r => !!(r?.guess?.draft || r?.guess?.illustrative || SOFT.has(roomWorst(r).s));
export const sizeStatus = (r, it) => {
  if (r?.guess?.draft) return t('draftStatus');
  if (r?.guess?.illustrative) return t('illustrativeStatus');
  const m = worst([roomWorst(r), ...(it ? ['w', 'd', 'h'].map(k => itemM(it, k)).filter(q => q.s !== 'typed' || !r.guess.verified) : [])]);
  if (m.gone) return t('draftStatus');
  if (CAL.has(m.s)) return t('calEstimate');
  return t(SOFT.has(m.s) ? 'estimated' : WORD[m.s] || 'entered');
};
export const ceilingText = (r, it) => {
  if (r?.guess?.draft) return '';
  const {gap,state} = headroom(r,it);
  return state === 'no' ? t('tooTall',{n:Math.ceil(-gap)}) :
    state === 'tight' ? t('closeTop',{n:Math.floor(gap)}) : '';
};
export function roomLabel(r) {
  if (r?.guess?.draft) return t('draftStatus');
  return sizeStatus(r) + ' · ' + t('ceiling') + ' ' + tallText(r.h);
}
export { provenance };

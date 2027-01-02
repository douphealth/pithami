import { t, tallText } from './words.js';
import { headroom, roofKnown } from './clearance.js';
import { roomWorst, wallsWorst, itemM, worst, provenance } from './sure.js';
import './words-sure.js';
/* one word for where the lengths of a room, or of a piece in it, come from: the least certain one speaks for all */
const SOFT = new Set(['guess', 'photo', 'cal', 'track', 'depth']), CAL = new Set(['cal', 'track', 'depth']), WORD = { lidar: 'su_s_lidar', tape: 'measured' };
export const estimatedRoom = r => !!(r?.guess?.draft || r?.guess?.illustrative || SOFT.has(roomWorst(r).s));
export const sizeStatus = (r, it) => {
  if (r?.guess?.draft) return t('draftStatus');
  if (r?.guess?.illustrative) return t('illustrativeStatus');
  const m = worst([wallsWorst(r), ...(it ? ['w', 'd', 'h'].map(k => itemM(it, k)).filter(q => q.s !== 'typed' || !r.guess.verified) : [])]);
  if (m.gone) return t('draftStatus');
  if (CAL.has(m.s)) return t('calEstimate');
  return t(SOFT.has(m.s) ? 'estimated' : WORD[m.s] || 'entered');
};
export const ceilingText = (r, it) => {
  if (r?.guess?.draft) return '';
  const {gap,state,top,low} = headroom(r,it);
  if (state === 'unsure') return low ? '' : t('roofAsk',{n:Math.ceil(top)});
  return state === 'no' ? t('tooTall',{n:Math.ceil(-gap)}) :
    state === 'tight' ? t('closeTop',{n:Math.floor(gap)}) : '';
};
/* the same, and for a low piece that nothing was checked above it: for cards and papers that say "fits" */
export const ceilingNote = (r, it) => ceilingText(r, it) || (!r?.guess?.draft && headroom(r, it).state === 'unsure' ? t('roofOpen') : '');
/* the ceiling speaks for itself: a number only if somebody measured it, or if it was seen in a photo */
export const roofLabel = r => t('ceiling') + (roofKnown(r) ? ' ' + tallText(r.h) :
  r.sure?.h?.s === 'photo' && !r.sure.h.gone ? ' ~' + tallText(r.h) : ': ' + t('roofNone'));
export function roomLabel(r, it) {
  if (r?.guess?.draft) return t('draftStatus');
  return sizeStatus(r, it) + ' · ' + roofLabel(r);
}
export { provenance };

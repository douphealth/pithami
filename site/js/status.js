import { t } from './words.js';
import { headroom } from './clearance.js';
import { roomWorst, itemM, worst } from './sure.js';
import './words-sure.js';
/* one word for where the lengths of a room, or of a piece in it, come from: the least certain one speaks for all */
const SOFT = new Set(['guess', 'photo', 'cal', 'track', 'depth']), WORD = { lidar: 'su_s_lidar', tape: 'measured' };
export const estimatedRoom = r => SOFT.has(roomWorst(r).s);
export const sizeStatus = (r, it) => { const m = worst([roomWorst(r), ...(it ? ['w', 'd', 'h'].map(k => itemM(it, k)).filter(q => q.s !== 'typed' || !r.guess.verified) : [])]); return t(SOFT.has(m.s) ? 'estimated' : WORD[m.s] || 'entered'); };
export const ceilingText = (r, it) => {
  const {gap,state} = headroom(r,it);
  return state === 'no' ? t('tooTall',{n:Math.ceil(-gap)}) :
    state === 'tight' ? t('closeTop',{n:Math.floor(gap)}) : '';
};
export function roomLabel(r) {
  return sizeStatus(r) + ' · ' + t('ceiling') + ' ' + r.h + ' ' + t('cm');
}

import { t } from './words.js';
import { headroom } from './clearance.js';
export const estimatedRoom = r => !!(r.guess?.size || r.guess?.height !== false || r.guess?.photo);
export const sizeStatus = (r, it) => t(estimatedRoom(r) || it?.guess ? 'estimated' : r.guess.verified ? 'measured' : 'entered');
export const ceilingText = (r, it) => {
  const {gap,state} = headroom(r,it);
  return state === 'no' ? t('tooTall',{n:Math.ceil(-gap)}) :
    state === 'tight' ? t('closeTop',{n:Math.floor(gap)}) : '';
};
export function roomLabel(r) {
  return sizeStatus(r) + ' · ' + t('ceiling') + ' ' + r.h + ' ' + t('cm');
}

/* The first check is disposable. Saved rooms stay on their original board. */
import { S, touched, nameOf, openRoom } from '../store.js';
import { t, lang } from '../words.js';
import { h, add, btn } from '../dom.js';
import { unstage } from '../start-kit.js';
import { startTrial, endTrial, tools } from './trial.js';

let board = null;
export default {
  mode: 'room',
  draw(A, el) {
    if (S.screen === 'quick' || !S.rooms.some(touched)) {
      if (board?.shown) { board.leave(A); board.shown = false; unstage(); }
      startTrial(A, el);
      return;
    }
    endTrial();
    if (!touched(S.room)) openRoom(S.rooms.find(touched).id);
    const four = h('div', { cls: 'st-acts' });
    add(el, btn(t('goOn', { name: nameOf(S.room) }), () => A.go(S.room.items.length || !S.room.guess.door ? 'answer' : 'size'), 'main'),
      h('div',{cls:'st-two'},
        btn(lang()==='el'?'Γρήγορος έλεγχος':'Quick fit',()=>A.go('quick'),'soft','ruler'),
        btn(t('moreTools'),()=>tools(A),'soft','more')), four);
    if (board) { board.shown = true; board.draw(A, four); return; }
    A.head({ word: t(A.asked ? 'myRooms' : 'st_home'), sub: ' ' });
    const turn = A.turn;
    import('../home-board.js').then(m => {
      if (S.screen === 'home' && four.isConnected && turn === A.turn) {
        board = m.default; board.shown = true; board.draw(A, four);
      }
    }).catch(A.lost);
  },
  leave(A) {
    endTrial(); A.asked = false;
    if (board?.shown) { board.leave(A); board.shown = false; }
    unstage();
  },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  on: { grab() {}, pick() {}, open() {}, wall() {}, live() {}, drop() {}, slide() {}, place() {}, gap() {} }
};

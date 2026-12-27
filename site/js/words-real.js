/* Words of the switch between the room of the photo and the drawing: Greek, English */
export const REAL = {
  real_what: ['Πώς φαίνεται το δωμάτιο', 'How the room is shown'],
  real_as: ['Όπως είναι', 'As it is'],
  real_draw: ['Σχέδιο', 'Drawing']
};
/** the words in the language of the page; the app's own t may bring others under the same names */
export const word = (k, t) => { const s = t ? t(k) : k; return s && s !== k ? s : REAL[k][/^en/i.test(document.documentElement.lang) ? 1 : 0]; };

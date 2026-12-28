/* The words and the style sheet of the parts for moving things (3D, plan beside 3D, rooms in their places, another device). css() puts the sheet on the page once.
   phone(): fingers only, no mouse anywhere: then the other device is a computer, not a phone. */
import { addWords } from './words.js';
import { $, h } from './dom.js';
import { words } from './words-move.js';

addWords(words);
export const phone = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
let there = null; export const css = () => there || (there = new Promise(r => { if ($('#css-move')) return r(); document.head.append(h('link', { rel: 'stylesheet', href: 'move.css', id: 'css-move', on: { load: () => r(), error: () => { there = null; r(); } } })); }));

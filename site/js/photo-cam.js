/* The camera of the app (screens/cam.js: a layer over the page) as the photo page and the result page use it. A browser lets a camera open only right in a tap, so the file and
   everything it needs must be here before the tap:
     load()     fetches it, once; → the module, or null where it is missing or this phone has no camera for it
     camera()   the module when it is ready, else null: then the phone's own camera is asked through the file field
     source(by) one word for how the scale was found, out of the words of the different ways into the app: 'phone' | 'sheet' | 'typed' | 'guess' */
let m = null, asked = null;
export const load = () => asked || (asked = import('./screens/cam.js').then(async q => { if (typeof q.open !== 'function') return null; await q.ready; return m = q; }).catch(() => null));
export const camera = () => m, lose = () => { m = null; };
export const source = by => ({ track: 'phone', ar: 'phone', phone: 'phone', sheet: 'sheet', a4: 'sheet', typed: 'typed', wall: 'typed' })[by] || 'guess';

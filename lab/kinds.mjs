import { KINDS as K, make } from '../app/site/js/catalog.js';
console.log(Object.entries(K).map(([k, v]) => `${k}(${v.g || ''}${v.back ? ' wall' : ''}${v.disc ? ' round' : ''}${v.flat ? ' flat' : ''}) w${v.w} d${v.d} h${v.h}`).join('\n'));
console.log(JSON.stringify(make('wardrobe')), JSON.stringify(make('rug') || 0));

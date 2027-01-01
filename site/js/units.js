/* Metres, or feet and inches. Only how a length is written and read changes; inside everything stays centimetres.
   A room is told in feet and inches, a piece of furniture and a door in inches alone, the way shops and tapes there tell it. */
let U = 'm';
export const unit = () => U;
export const setUnit = u => { U = u === 'ft' ? 'ft' : 'm'; };
/* the first guess: rooms are measured in feet in the United States, Liberia and Myanmar */
export const guessUnit = nav => /-(US|LR|MM)\b/i.test(nav || '') ? 'ft' : 'm';
/* 419 becomes 13′ 9″ */
export const feet = cm => { const n = Math.round(cm / 2.54); return Math.floor(n / 12) + '′ ' + n % 12 + '″'; };
/* 136 becomes 4′ 5″ and 20 becomes 8″. The free way is rounded down and what is missing is rounded up, so that no number promises more than there is */
export const inches = (cm, way = Math.round) => { const n = Math.max(0, way(cm / 2.54 + (way === Math.floor ? 1e-6 : way === Math.ceil ? -1e-6 : 0))); return n < 12 ? n + '″' : Math.floor(n / 12) + '′ ' + n % 12 + '″'; };
/* 91.4 becomes 36, 92.7 becomes 36.5 and 95 becomes 37.4: a whole inch or a quarter that was typed comes back as it was, although millimetres are kept.
   Math.floor for what may be at most so large */
export const inchNo = (cm, way) => { const v = cm / 2.54, q = Math.round(v * 4) / 4; return Math.abs(v - q) < 0.021 ? q : (way || Math.round)(v * 10) / 10; };
/* cm² as square feet */
/* the short number on a tape: 156, or 5′ 1″ */
export const mark = (cm, way) => U === 'ft' ? inches(cm, way) : String((way || Math.round)(cm));
export const squareFeet = a => Math.round(a / 929.0304);

/* What a person means by 13'9", 13 ft 9 in, 13 9, 13.9, 139, 13.75, 84 in. Returns centimetres, or null when the text is not about feet or inches.
   A phone's number pad has no ' and no ", so a point stands for them: 13.9 is 13 feet 9 inches, 13.11 is 13 feet 11. Any other two digits are a part of a foot: 13.75 is 13 feet 9.
   In metres only text that names feet or inches is read here, because 4'20 is how many people write 4.20 m. */
export function readFeet(text, room) {
  const s = String(text || '').trim().toLowerCase().replace(/[’'′‘`]{2}|[”“″]/g, '"').replace(/[’′‘`]/g, "'").replace(/,/g, '.').replace(/\s+/g, ' '), named = /"|ft|feet|foot|inch|\din\b|\d in\b/.test(s), cm = (f, i) => (f * 12 + i) * 2.54; if (!s || /cm|εκ|ek|\dm|\d m|μ/.test(s) || !named && (U !== 'ft' || !room)) return null;
  let m = s.match(/^(\d+(?:\.\d+)?) ?(?:'|ft\.?|feet|foot) ?(?:(\d+(?:\.\d+)?) ?(?:"|inches|inch|in\.?)?)?$/); if (m) return cm(+m[1], +(m[2] || 0)); m = s.match(/^(\d+(?:\.\d+)?) ?(?:"|inches|inch|in\.?)$/); if (m) return cm(0, +m[1]); if (U !== 'ft' || !room) return null;
  m = s.match(/^(\d+)[ '](\d{1,2})$/); if (m && +m[2] < 12) return cm(+m[1], +m[2]); m = s.match(/^(\d+)\.(\d*)$/); if (m) return /^(\d|0\d|1[01])$/.test(m[2]) ? cm(+m[1], +m[2]) : cm(+(m[1] + '.' + (m[2] || 0)), 0);
  m = s.match(/^\d+$/); if (!m) return NaN; const n = +s; if (n < 50) return cm(n, 0); const two = n % 100, ft = Math.floor(n / 100); return (two === 10 || two === 11) && ft >= 3 ? cm(ft, two) : cm(Math.floor(n / 10), n % 10);
}

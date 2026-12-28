/* Do the person's tape measurements agree with the photo and with each other? Worked out on the phone, nothing is sent anywhere.
     check(known, err) → [{ kind: 'apart', a, b, pct } | { kind: 'far', a, was, pct }]   empty: nothing to ask
       known: [{ t, id, raw, own, cm }] the typed lengths that say something about the size of the whole room (got.js: tells()):
              raw: what the photo read there in cm, own: doubt of its two ends in parts, cm: what the tape says
       err:   doubt of the photo's own size in parts, right in 9 cases of 10
     'apart': two tape measurements ask for different sizes of the same room, by more than their ends can explain: one of them is a slip, or a corner sits wrong
     'far':   one tape measurement is far from what the photo read, more than its doubt allows: a slip of the finger (m for cm, 6 for 3) or the wrong wall
   Plain sums, no page. */
export const APART = 0.03, FAR = 0.25;
export function check(known, err = 0.15) {
  const L = (known || []).filter(q => q && q.t !== 'eye' && q.cm > 0 && q.raw > 0), f = L.map(q => Math.log(q.cm / q.raw)), out = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = Math.abs(f[i] - f[j]); if (d - Math.hypot(L[i].own || 0, L[j].own || 0) > APART) out.push({ kind: 'apart', a: L[i], b: L[j], pct: Math.round((Math.exp(d) - 1) * 100) }); }
  // with two that contradict each other the question is already asked; a single one is weighed against the photo
  if (!out.length) L.forEach((q, i) => { const d = Math.abs(f[i]); if (d > Math.max(FAR, 1.5 * Math.hypot(err || 0, q.own || 0))) out.push({ kind: 'far', a: q, was: q.raw, pct: Math.round((Math.exp(d) - 1) * 100) }); });
  return out.sort((p, q) => q.pct - p.pct);
}

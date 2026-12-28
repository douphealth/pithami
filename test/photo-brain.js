/* Stands in for js/brain.js in the tests of the photo page: what the real nets saw in the real photo, kept in pi6/data. The server says which photo it is (/data/now.*).
   window.BSET = { ms, mb, load, fail: '' | 'net' | 'old', break } */
const O = { mb: 0, load: 600, ms: 60, fail: '', ...(window.BSET || {}) }; window.BRAIN = O; const wait = ms => new Promise(r => setTimeout(r, ms));
export const dots = () => new Uint8ClampedArray(4); // js/big.js asks for it
export const brain = {
  able: () => O.fail !== 'old', size: async () => O.mb, stop() { O.stopped = true; },
  async start({ progress } = {}) { for (let i = 1; i <= 10; i++) { await wait(O.load / 10); if (O.fail) throw Object.assign(new Error(O.fail), { why: O.fail }); if (progress) progress(i / 10); } O.on = true; },
  async look(img, o = {}) {
    O.looks = (O.looks || 0) + 1; await wait(O.ms); if (O.break) throw new Error(O.break); const t = await (await fetch('/data/now.json', { cache: 'no-store' })).json(), get = async e => (await fetch('/data/now.' + e, { cache: 'no-store' })).arrayBuffer(), lab = new Uint8Array(await get('lab')); let dep = new Float32Array(await get('dep')); if (t.k !== 1) dep = dep.map(v => v * t.k); if (o.phase) o.phase('names');
    return { lab, dep, dw: t.dw, dh: t.dh, box: t.box || undefined, ms: O.ms };
  }
};

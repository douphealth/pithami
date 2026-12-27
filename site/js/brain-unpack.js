/* How the packed nets (see test/brain-pack.mjs) become whole again. */
/** gives the memory of large arrays back at once, not some time later: a phone has little of it */
export const gone = (...L) => { for (const a of L) try { const u = a.buffer; if (u.transfer) u.transfer(0); else structuredClone(u, { transfer: [u] }); } catch { /* then later */ } };
/** pieces of one deflated file → the file */
export async function inflate(parts, full, flat = true) {
  const all = new Uint8Array(full); let n = 0;
  if (flat) { const s = new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); for (; ;) { const { done, value } = await s.read(); if (done) break; all.set(value, n); n += value.length; } } else for (const p of parts) { all.set(p, n); n += p.length; }
  if (n !== full) throw new Error('unpack'); return all;
}
/** the packed parts → the ONNX file without its tables, and the tables as 32-bit numbers (short: as 16-bit numbers, for the graphics chip) */
export async function unpack(N, parts, short) {
  const all = await inflate(parts, N.full, N.flat);
  const w = short ? new Float16Array(N.room / 4) : new Float32Array(N.room / 4); let p = N.head;
  for (const [off, count, kind, rows] of N.tables) {
    const o = off / 4;
    if (kind === 0) { w.set(new Float32Array(all.slice(p, p + count * 4).buffer), o); p += count * 4; }
    else if (kind === 1 && short) { new Uint8Array(w.buffer).set(all.subarray(p, p + count * 2), o * 2); p += count * 2; }
    else if (kind === 1) { const h = new Uint16Array(all.slice(p, p + count * 2).buffer); for (let i = 0; i < count; i++) { const v = h[i], e = v >> 10 & 31, m = v & 1023; w[o + i] = (v & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); } p += count * 2; }
    else { const s = new Float32Array(all.slice(p, p + rows * 4).buffer), q = new Int8Array(all.buffer, p + rows * 4, count), k = count / rows; for (let r = 0, i = 0; r < rows; r++) { const f = s[r]; for (let e = i + k; i < e; i++) w[o + i] = q[i] * f; } p += rows * 4 + count; }
  }
  const head = all.slice(0, N.head); gone(all); return { head, w: new Uint8Array(w.buffer) };
}

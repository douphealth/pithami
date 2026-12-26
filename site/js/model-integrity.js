// Verify on-demand models before running them, including cache hits from earlier releases.
// The service worker only preloads the small application files.
export const expected = Object.freeze({
  "see/deep-1-8645be3f.bin": "8645be3f772673363f2adae7d3b87107e5114caf0308a68bf5ab9cc693e1d64a",
  "see/deep-2-33aff66e.bin": "33aff66e9132d312dd7ca9ed535b72b2414f25a52ef56145a2392f2a573c2397",
  "see/deep-3-174676eb.bin": "174676eb808a42e8ba86e743c213d45863b7ce59cf8495213a608deadbb0a498",
  "see/engine.wasm": "77ebb28a6d34f371dbbf2086b7f2de8994acd8ea5a3cf1fa24d2c26c840cac7b",
  "see/names-1-af6d0548.bin": "af6d0548c169007640eac8e55bf9101135445c4c8ea8c3b1026ca7ffbdcea082",
  "see/net.bin": "ac1a87184e19864b368db427dddc001b634aca83893c4e87ede0aaee052b661a",
  "see/net.json": "ccbdf287cead7c09ebeacf7879fa2a96762d026330fd3338645b73fd5e99b91d",
  "see/ort-1.31.1.bin": "ac0b31e0407bb74d4550cdccf83c759782f7a488df567748ce5614686dcef409"
});
export async function intact(name, bytes) {
  if (!expected[name]) return false;
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===expected[name];
}

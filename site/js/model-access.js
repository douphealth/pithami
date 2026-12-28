// The network type is often missing, especially on iOS. Ask before any
// uncached recognition download. Local cache hits need no permission.
let allowed = false;
export function allowModels() { allowed = true; }
const dear = () => { const c = typeof navigator !== 'undefined' && navigator.connection; return !!c && (c.saveData === true || c.type === 'cellular'); };
export function modelsAllowed() { return allowed || !dear(); }

// This older detector is a separate download. Consenting to a room scan does
// not authorize a second model, or vice versa.
let furniture = false;
export function allowFurniture() { furniture = true; }
export function furnitureAllowed() { return furniture || !dear(); }
export async function furnitureReady() {
  try {
    const cache = await caches.open('see-pithami-1');
    return (await Promise.all(['engine.wasm','net.json','net.bin'].map(n=>cache.match('/see/'+n)))).every(Boolean);
  } catch { return false; }
}

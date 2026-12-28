// The network type is often missing, especially on iOS. Ask before any
// uncached recognition download. Local cache hits need no permission.
let allowed = false;
export function allowModels() { allowed = true; }
export function modelsAllowed() { return allowed; }

// This older detector is a separate download. Consenting to a room scan does
// not authorize a second model, or vice versa.
let furniture = false;
export function allowFurniture() { furniture = true; }
export function furnitureAllowed() { return furniture; }
export async function furnitureReady() {
  try {
    const cache = await caches.open('see-pithami-1');
    return (await Promise.all(['engine.wasm','net.json','net.bin'].map(n=>cache.match('/see/'+n)))).every(Boolean);
  } catch { return false; }
}

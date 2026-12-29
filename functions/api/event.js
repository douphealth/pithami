import { asked, json } from '../_lib/shop.js';
import { event } from '../_lib/count.js';
export async function onRequestPost({ request, env, waitUntil }) { const q = await asked(request, 2000); if (!q || q.consent !== true) return json({ ok: false }, 400); waitUntil(event(env, q)); return json({ ok: true }); }

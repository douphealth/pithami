import { checkout, asked, json } from '../_lib/shop.js';
export async function onRequestPost({ request, env }) { const q = await asked(request); if (!q) return json({ error: 'text' }, 400); try { return await checkout(env, new URL(request.url).origin, q); } catch (e) { console.error(String(e && e.message)); return json({ error: 'stripe' }, 502); } }

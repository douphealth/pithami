import { delivered, asked, json } from '../_lib/shop.js';
export async function onRequestPost({ request, env, waitUntil }) { const q = await asked(request); return q ? delivered(env, q, p => waitUntil(p)) : json({ error: 'text' }, 400); }

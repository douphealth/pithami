import { order, asked, json } from '../_lib/shop.js';
export async function onRequestPost({ request, env }) { const q = await asked(request); return q ? order(env, q) : json({ error: 'text' }, 400); }

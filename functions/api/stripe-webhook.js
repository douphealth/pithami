import { webhook } from '../_lib/shop.js';
export const onRequestPost = async ({ request, env, waitUntil }) => webhook(env, await request.text(), request.headers.get('Stripe-Signature'), p => waitUntil(p));

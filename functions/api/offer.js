import { offer, json } from '../_lib/shop.js';
export const onRequestGet = async ({ env }) => json(await offer(env));

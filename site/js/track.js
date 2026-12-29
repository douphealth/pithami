/* Counting, only after a clear yes and only through our own address: no script of anybody else, no cookie. The list of names below is the whole of what can be told.
   Never sent: photos, plans, lengths, names of rooms, products a person typed. The server (functions/_lib/count.js) checks the same list again.
     track(name)   consent() → { id, utm } after a yes, otherwise null */
import { SITE } from './site.js';
import { t } from './words.js';
import './words-more.js';
import { h, btn } from './dom.js';

export const NAMES = ['landing', 'scan_start', 'scan_done', 'fit_check', 'compare_view', 'offer_view', 'checkout_start'], UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ttclid'];
const KEY = 'pithami.count', read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { } }, random = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
let came = null, wait = [], told = new Set(); const DNT = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
/* where the visitor came from is held in memory until there is a yes */
export function arrive() { if (!SITE.count) return; const q = new URLSearchParams(location.search), o = {}; for (const k of UTM) { const v = q.get(k); if (v) o[k] = v.replace(/[^\w.~-]/g, '').slice(0, k === 'ttclid' ? 500 : 80); } came = o; track('landing'); }
export function consent() { const c = SITE.count && !DNT() && read(); return c && c.yes === true && /^[0-9a-f]{24}$/.test(c.id) ? { id: c.id, utm: c.utm || {} } : null; }
export function track(name) { if (!SITE.count || DNT() || !NAMES.includes(name) || told.has(name)) return; const c = read(); if (c && c.yes === false) return; if (!c) { if (!wait.includes(name)) wait.push(name); if (name !== 'landing') ask(); return; } told.add(name); send(name); }
function send(name) { const c = consent(); if (!c) return; fetch('/api/event', { method: 'POST', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, event: random(), consent: true, ...c }) }).catch(() => { }); }
/* asked once, small, after the first real use; without an answer nothing is counted */
function ask() { if (document.getElementById('ask-count')) return; const done = yes => { write(yes ? { yes, id: random(), utm: came || {} } : { yes }); box.remove(); if (yes) for (const n of wait) { told.add(n); send(n); } wait = []; }, box = h('div', { id: 'ask-count', role: 'dialog', 'aria-label': t('ask_count') }, h('p', null, t('ask_count')), h('div', { cls: 'row' }, btn(t('ask_no'), () => done(false), 'soft'), btn(t('ask_yes'), () => done(true), 'soft'))); document.body.append(box); }

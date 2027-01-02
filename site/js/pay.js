/* The one thing that may cost something: the purchase report with the comparison. The checks, the warnings and the plain plan on paper are never behind it.
     gate(A)           true: go on. false: offer shown, payment opening, or payment service unavailable (fails closed — never leaks paid entitlement on transient outage)
     settle(A)         after coming back from the payment page: waits for the server, which waits for the bank. Coming back is no proof of anything
     recordDelivery()  tracks rendered / download_requested / share_completed / print_requested separately without falsely inferring receipt from preview
     delivered()       explicit server fulfillment signal, never triggered by opening preview alone
   The room stays on this device all the time. The server gets a random code and the language, nothing about the room. */
import { S, flush, save } from './store.js';
import { t, lang } from './words.js';
import './words-more.js';
import { h, btn, sheet, shut, say } from './dom.js';
import { SITE } from './site.js';
import { track, consent } from './track.js';

const KEY = 'pithami.order';
const get = () => { try { return typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(KEY)) || null : null; } catch { return null; } };
const set = o => { try { if (typeof localStorage === 'undefined') return; if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch { } };
const api = async (path, body) => { const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }); if (!r.ok || !/json/.test(r.headers.get('Content-Type') || '')) throw new Error('api ' + r.status); return r.json(); };

const STAGES = new Set(['rendered', 'download_requested', 'share_completed', 'print_requested']);
const deliveryLog = [];
export const lifecycle = () => deliveryLog.slice();

/* Validate offer payload shape so corrupt/partial responses never silently unlock paid reports or crash checkout UI. */
export function classifyOffer(o) {
  if (!o || typeof o !== 'object' || typeof o.enabled !== 'boolean') return { enabled: false, status: 'unavailable' };
  if (!o.enabled) return { enabled: false, status: o.reason === 'unavailable' ? 'unavailable' : 'disabled' };
  const ok = Number.isInteger(o.amount) && o.amount > 0 && typeof o.currency === 'string' && /^[a-z]{3}$/i.test(o.currency) &&
    Number.isInteger(o.refundDays) && o.refundDays >= 0 && typeof o.seller === 'string' && o.seller.trim() &&
    typeof o.contact === 'string' && o.contact.trim() && o.terms && typeof o.terms.en === 'string' && typeof o.terms.el === 'string' &&
    o.privacy && typeof o.privacy.en === 'string' && typeof o.privacy.el === 'string';
  return ok ? { ...o, status: 'enabled' } : { enabled: false, status: 'unavailable' };
}

export async function offer(payEnabled = SITE.pay) {
  if (!payEnabled) return { enabled: false, status: 'free' };
  try { return classifyOffer(await api('offer')); }
  catch { return { enabled: false, status: 'unavailable' }; }
}
export const price = o => new Intl.NumberFormat(lang() === 'el' ? 'el-GR' : 'en-IE', { style: 'currency', currency: o.currency.toUpperCase() }).format(o.amount / 100);

const VALID_STATES = new Set(['paid', 'refunded', 'pending', 'failed', 'none']);
/* what the server says about the code of this device: paid | refunded | pending | failed | none. Without a connection a payment that was seen before still counts, for a month */
export async function state(code = (get() || {}).code, restore = false) { if (!code) return 'none'; try { const raw = (await api('order', { code, ...(restore ? { restore: true } : {}) }))?.state, s = VALID_STATES.has(raw) ? raw : 'unknown', o = get(); if (o && o.code === code && s !== 'unknown') set({ ...o, state: s, seen: s === 'paid' ? Date.now() : 0 }); return s; } catch { const o = get(); return o && o.code === code && o.state === 'paid' && Date.now() - o.seen < 30 * 864e5 ? 'paid' : 'unknown'; } }

export async function gate(A, payEnabled = SITE.pay) {
  const o = await offer(payEnabled);
  if (o.status === 'free' || o.status === 'disabled') return true;
  const s = await state();
  if (s === 'paid') return true;
  if (o.status !== 'enabled') {
    say(t('pay_unavail'), null, 9000);
    return false;
  }
  show(A, o); track('offer_view');
  if (s === 'refunded') { set(null); say(t('pay_back'), null, 8000); }
  return false;
}
/* nobody is sent to pay unless this device surely keeps the room and the code that opens the report again */
export function keeps(code) {
  save(); flush(); if (!S.kept || S.full) return false;
  const was = get(); set({ ...(was || {}), code: code || was?.code || 'try', state: code ? 'pending' : was?.state || 'none', seen: was && !code ? was.seen : 0 });
  const ok = (get() || {}).code === (code || was?.code || 'try'); if (!code) set(was); return ok;
}
function show(A, o) {
  const go = btn(t('pay_go', { price: price(o) }), async () => { go.disabled = true; if (!keeps()) { go.disabled = false; say(t('pay_noKeep'), [t('saveCopy'), () => import('./screens/doubt.js').then(m => m.file(A)).catch(A.lost)], 12000); return; } try { const q = await api('checkout', { lang: lang(), ...(consent() ? { count: consent() } : {}) }); if (!/^https:\/\/checkout\.stripe\.com\//.test(q.url)) throw new Error('address'); if (typeof q.code !== 'string' || !keeps(q.code)) throw new Error('not kept'); track('checkout_start'); location.assign(q.url); } catch (e) { console.warn(e); go.disabled = false; say(t('pay_err'), null, 8000); } }, 'main');
  const text = (title, body) => btn(t(title), () => sheet(t(title), [h('p', { cls: 'pay-text' }, body), h('div', { cls: 'foot' }, btn(t('back'), () => show(A, o), 'soft', 'back'))]), 'text');
  sheet(t('pay_h'), [h('p', null, t('pay_get')), h('p', { cls: 'hint' }, t('pay_s')), h('p', { cls: 'hint' }, t('pay_refund', { n: o.refundDays }) + ' ' + t('pay_seller', { name: o.seller + ', ' + o.contact })), h('div', { cls: 'row' }, text('pay_terms', o.terms[lang()]), text('pay_privacy', o.privacy[lang()]), btn(t('pay_code'), () => code(A), 'text')), h('div', { cls: 'foot' }, go)]);
}
function code(A) { const f = h('input', { cls: 'field', id: 'pay-code', type: 'text', autocomplete: 'off', maxlength: '20', 'aria-label': t('pay_code') }), err = h('p', { cls: 'q-error', role: 'alert' }); sheet(t('pay_code'), [h('p', null, t('pay_codeS')), f, err, h('div', { cls: 'foot' }, btn(t('next'), async () => { const v = f.value.trim().toUpperCase(), s = await state(v, true); if (s !== 'paid') { err.textContent = t('pay_codeBad'); return; } set({ code: v, state: 'paid', seen: Date.now() }); shut(true); A.go('compare'); }, 'main', 'check'))]); f.focus(); }
/* at most a minute: the message of the bank usually comes within seconds. The code is on the receipt as well */
export async function settle(A) {
  const q = new URLSearchParams(location.search), how = q.get('pay'); if (!how || !SITE.pay) return; q.delete('pay'); try { history.replaceState(history.state, '', location.pathname + (q.size ? '?' + q : '') + location.hash); } catch { }
  const o = get(); if (!o) return; if (how === 'no') { set(null); say(t('pay_no'), null, 9000); return; } say(t('pay_wait'), null, 60000); for (let i = 0; i < 20; i++) { const s = await state(); if (s === 'paid') { say(t('pay_ok', { code: o.code }), [t('cmp_report'), () => import('./report.js').then(m => m.report(A, true)).catch(A.lost)], 20000); return; } if (s === 'failed' || s === 'refunded') { set(null); say(t(s === 'failed' ? 'pay_no' : 'pay_back'), null, 9000); return; } await new Promise(r => setTimeout(r, i < 5 ? 1500 : 4000)); } say(t('pay_wait'), null, 6000);
}
export function recordDelivery(stage, kind = 'report') {
  if (!STAGES.has(stage)) return null;
  const entry = { stage, kind, at: Date.now() };
  deliveryLog.push(entry);
  if (deliveryLog.length > 30) deliveryLog.shift();
  const o = get();
  if (o && o.state === 'paid') {
    const stages = { ...(o.stages || {}), [stage]: entry.at };
    set({ ...o, stages });
  }
  return entry;
}
/* Explicit server delivery signal — NEVER invoked merely by opening report preview or desktop <a download>. */
export async function delivered(payEnabled = SITE.pay) { const o = get(); if (!payEnabled || !o || o.state !== 'paid' || o.told) return false; try { await api('delivered', { code: o.code }); set({ ...get(), told: 1 }); return true; } catch { return false; } }

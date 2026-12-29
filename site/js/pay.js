/* The one thing that may cost something: the purchase report with the comparison. The checks, the warnings and the plain plan on paper are never behind it.
     gate(A)      true: go on. false: the offer is on the screen, or the payment page is opening
     settle(A)    after coming back from the payment page: waits for the server, which waits for the bank. Coming back is no proof of anything
     delivered()  the report was made; told once
   The room stays on this device all the time. The server gets a random code and the language, nothing about the room. */
import { flush } from './store.js';
import { t, lang } from './words.js';
import './words-more.js';
import { h, btn, sheet, shut, say } from './dom.js';
import { SITE } from './site.js';
import { track, consent } from './track.js';

const KEY = 'pithami.order', get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }, set = o => { try { if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch { } };
const api = async (path, body) => { const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }); if (!r.ok || !/json/.test(r.headers.get('Content-Type') || '')) throw new Error('api ' + r.status); return r.json(); };
export async function offer() { if (!SITE.pay) return { enabled: false }; try { return await api('offer'); } catch { return { enabled: false }; } }
export const price = o => new Intl.NumberFormat(lang() === 'el' ? 'el-GR' : 'en-IE', { style: 'currency', currency: o.currency.toUpperCase() }).format(o.amount / 100);

/* what the server says about the code of this device: paid | refunded | pending | failed | none. Without a connection a payment that was seen before still counts, for a month */
export async function state(code = (get() || {}).code) { if (!code) return 'none'; try { const s = (await api('order', { code })).state, o = get(); if (o && o.code === code) set({ ...o, state: s, seen: s === 'paid' ? Date.now() : 0 }); return s; } catch { const o = get(); return o && o.code === code && o.state === 'paid' && Date.now() - o.seen < 30 * 864e5 ? 'paid' : 'unknown'; } }
export async function gate(A) {
  const o = await offer(); if (!o.enabled) return true; const s = await state(); if (s === 'paid') return true; if (s === 'refunded') { set(null); say(t('pay_back'), null, 8000); } show(A, o); track('offer_view'); return false;
}
function show(A, o) {
  const go = btn(t('pay_go', { price: price(o) }), async () => { go.disabled = true; try { flush(); const q = await api('checkout', { lang: lang(), ...(consent() ? { count: consent() } : {}) }); if (!/^https:\/\/checkout\.stripe\.com\//.test(q.url)) throw new Error('address'); set({ code: q.code, state: 'pending', seen: 0 }); track('checkout_start'); location.assign(q.url); } catch (e) { console.warn(e); go.disabled = false; say(t('pay_err'), null, 8000); } }, 'main');
  const text = (title, body) => btn(t(title), () => sheet(t(title), [h('p', { cls: 'pay-text' }, body), h('div', { cls: 'foot' }, btn(t('back'), () => show(A, o), 'soft', 'back'))]), 'text');
  sheet(t('pay_h'), [h('p', null, t('pay_get')), h('p', { cls: 'hint' }, t('pay_s')), h('p', { cls: 'hint' }, t('pay_refund', { n: o.refundDays }) + ' ' + t('pay_seller', { name: o.seller + ', ' + o.contact })), h('div', { cls: 'row' }, text('pay_terms', o.terms[lang()]), text('pay_privacy', o.privacy[lang()]), btn(t('pay_code'), () => code(A), 'text')), h('div', { cls: 'foot' }, go)]);
}
function code(A) { const f = h('input', { cls: 'field', id: 'pay-code', type: 'text', autocomplete: 'off', maxlength: '20', 'aria-label': t('pay_code') }), err = h('p', { cls: 'q-error', role: 'alert' }); sheet(t('pay_code'), [h('p', null, t('pay_codeS')), f, err, h('div', { cls: 'foot' }, btn(t('next'), async () => { const v = f.value.trim().toUpperCase(), s = await state(v); if (s !== 'paid') { err.textContent = t('pay_codeBad'); return; } set({ code: v, state: 'paid', seen: Date.now() }); shut(true); A.go('compare'); }, 'main', 'check'))]); f.focus(); }
/* at most a minute: the message of the bank usually comes within seconds. The code is on the receipt as well */
export async function settle(A) {
  const q = new URLSearchParams(location.search), how = q.get('pay'); if (!how || !SITE.pay) return; q.delete('pay'); try { history.replaceState(history.state, '', location.pathname + (q.size ? '?' + q : '') + location.hash); } catch { }
  const o = get(); if (!o) return; if (how === 'no') { set(null); say(t('pay_no'), null, 9000); return; } say(t('pay_wait'), null, 60000); for (let i = 0; i < 20; i++) { const s = await state(); if (s === 'paid') { say(t('pay_ok', { code: o.code }), [t('cmp_report'), () => import('./report.js').then(m => m.report(A, true)).catch(A.lost)], 20000); return; } if (s === 'failed' || s === 'refunded') { set(null); say(t(s === 'failed' ? 'pay_no' : 'pay_back'), null, 9000); return; } await new Promise(r => setTimeout(r, i < 5 ? 1500 : 4000)); } say(t('pay_wait'), null, 6000);
}
export async function delivered() { const o = get(); if (!SITE.pay || !o || o.state !== 'paid' || o.told) return; try { await api('delivered', { code: o.code }); set({ ...get(), told: 1 }); } catch { } }

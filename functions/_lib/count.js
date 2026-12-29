/* Counting on the server: Google Analytics 4 (Measurement Protocol) and TikTok (Events API), each only when its settings are there and only for a visitor who said yes.
   What leaves is built here from fixed names; whatever else a request holds is dropped. A purchase is told only by the message of the bank (shop.js), with the number of the order, so both sides can drop a second copy. */
const PAGE = new Set(['landing', 'scan_start', 'scan_done', 'fit_check', 'compare_view', 'offer_view', 'checkout_start']);
const GA = { landing: 'campaign_landing', scan_start: 'scan_start', scan_done: 'scan_complete', fit_check: 'fit_check', compare_view: 'product_comparison', offer_view: 'view_promotion', checkout_start: 'begin_checkout', purchase: 'purchase', report_delivered: 'report_delivered', refund: 'refund' };
const TT = { landing: 'ViewContent', checkout_start: 'InitiateCheckout', purchase: 'CompletePayment' };
const post = (url, body, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }).then(r => r.ok, () => false);
const word = v => typeof v === 'string' ? v.replace(/[^\w.~-]/g, '').slice(0, 80) : undefined;

async function tell(env, name, id, who, money) {
  const u = who.utm || {}, jobs = [], params = { engagement_time_msec: 1, session_id: parseInt(who.id.slice(0, 8), 16), campaign: word(u.utm_campaign), source: word(u.utm_source), medium: word(u.utm_medium), content: word(u.utm_content), ...(money || {}) };
  if (env.GA4_ID && env.GA4_SECRET && GA[name]) jobs.push(post(`${env.GA4_API || 'https://www.google-analytics.com'}/mp/collect?measurement_id=${encodeURIComponent(env.GA4_ID)}&api_secret=${encodeURIComponent(env.GA4_SECRET)}`, { client_id: who.id, non_personalized_ads: true, events: [{ name: GA[name], params: JSON.parse(JSON.stringify(params)) }] }));
  if (env.TIKTOK_PIXEL && env.TIKTOK_TOKEN && TT[name] && typeof u.ttclid === 'string' && u.ttclid) jobs.push(post(`${env.TIKTOK_API || 'https://business-api.tiktok.com'}/open_api/v1.3/event/track/`, { event_source: 'web', event_source_id: env.TIKTOK_PIXEL, data: [{ event: TT[name], event_time: Math.floor(Date.now() / 1000), event_id: id, user: { ttclid: u.ttclid }, page: { url: 'https://pithami.pages.dev/' }, properties: money ? { currency: money.currency, value: money.value } : {} }] }, { 'Access-Token': env.TIKTOK_TOKEN }));
  return Promise.all(jobs);
}
/* from the page */
export async function event(env, q) { if (!q || q.consent !== true || !PAGE.has(q.name) || !/^[0-9a-f]{24}$/.test(q.id) || !/^[0-9a-f]{24}$/.test(q.event)) return false; const { clean } = await import('./shop.js'); await tell(env, q.name, q.event, { id: q.id, utm: clean(q.utm) }); return true; }
/* from the till: name = purchase | refund | report_delivered, row = the order */
export async function count(env, name, row) { let who; try { who = JSON.parse(row.who); } catch { return; } if (!who || !/^[0-9a-f]{24}$/.test(who.id)) return; const money = name === 'report_delivered' ? null : { transaction_id: row.ref, currency: row.currency.toUpperCase(), value: row.amount / 100, ...(name === 'purchase' ? { items: [{ item_id: 'pithami_report', item_name: 'Purchase report', quantity: 1, price: row.amount / 100 }] } : {}) }; return tell(env, name, name === 'purchase' ? row.ref : row.ref + '-' + name, who, money); }

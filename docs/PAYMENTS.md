# Paying for the purchase report

Off by default, twice: `site/js/site.js` has `pay: false`, and the server stays closed while one of its settings is missing. While it is off nothing asks for money, no price is shown, and the comparison report is free.

Never paid: room setup, measuring, fit and clearance checks, the delivery check, warnings, uncertainty, the plain plan and the pocket list. Paid, when on: the comparison report as one payment. No subscription.

No price is decided yet. The price lives only in Stripe. The page and the server read it from there.

## What the owner sets

1. Stripe, test mode: one product, one one-time price. Copy the price id.
2. Cloudflare: `wrangler d1 create pithami-orders`, then `wrangler d1 execute pithami-orders --remote --file functions/schema.sql`. Bind it to the Pages project as `DB`.
3. Pages project, Settings, Variables and Secrets:

| name | what |
|---|---|
| `STRIPE_SECRET_KEY` | secret, first the `sk_test_` one |
| `STRIPE_WEBHOOK_SECRET` | secret of the endpoint `https://<site>/api/stripe-webhook` |
| `STRIPE_PRICE_ID` | the price id |
| `SELLER_NAME`, `SELLER_CONTACT` | who sells, and an address that is read |
| `REFUND_DAYS` | a number |
| `TERMS_EL`, `TERMS_EN`, `PRIVACY_EL`, `PRIVACY_EN` | the texts shown before paying |
| `SALES_LIVE` | `yes`, only when the live key goes in |

4. Webhook events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`.
5. In `site/js/site.js` set `pay: true`, run `node test/stamp.mjs`, publish to a preview branch first.

## How it works

- `/api/checkout` makes the Checkout Session. It takes only the language from the page. Price, amount and addresses come from the settings and from Stripe.
- The buyer gets a code of twelve signs. It is also in the description on Stripe's receipt. The server keeps only its fingerprint. "I have a code" opens the report on another device.
- A live key with `SALES_LIVE=yes` still sells nothing until the same database holds one test-mode order that was paid, delivered, opened again with its code (`restored`) and refunded in full. `proved()` in `functions/_lib/shop.js` checks it. So steps 1, 5 and 6 below are not only advice: do 6 before 5, because a refunded report no longer opens. A database made before this column needs `ALTER TABLE orders ADD COLUMN restored INTEGER;`.
- Access comes only from a signed webhook with the right session, amount and currency. Coming back from the payment page proves nothing.
- Every event is safe to repeat. A row changes only from the state it expects, so nothing is delivered, counted or refunded twice.
- A full refund in Stripe, or a dispute, closes the report. A partial refund does not.
- The room never leaves the device. It is saved before the payment page opens and is there afterwards.

## Tested, and not tested

`node test/till.mjs` runs the server code against a made-up Stripe and a real SQLite: closed by default, wrong and old signatures, wrong amount, currency, session and mode, double and late messages, failed and expired payments, a refund before the payment, disputes, counting.

**Still to do with the owner's test key, before any live charge:**

1. Pay with `4242 4242 4242 4242`. The report opens, `orders.status` is `paid`.
2. Leave the payment page. The room is unchanged, the message says that nothing was charged.
3. Pay with `4000 0000 0000 9995` (declined). No access.
4. Send the paid event again from the Stripe dashboard. Nothing changes.
5. Refund in full. The report closes.
6. Close the tab right after paying, open the site again, enter the code from the receipt.
7. Repeat 1 on a phone.

## While payments are off

`site/_redirects` answers `/api/offer` with the file `site/api/offer.json`: `{"enabled":false}`, so the address says plainly that nothing is for sale. When `functions/` is deployed, its `api/offer` has to answer instead: remove that line then, and check the address after the release. `npm run test:live` runs after every release and fails if the offer is enabled; that check has to be changed on purpose, together with the owner's decision.

The checkout asks first whether this device keeps the room and the recovery code. If it does not, no payment page is opened.

# Counting visits and campaigns

Off by default (`count: false` in `site/js/site.js`). When it is on:

- One question, once, after the first real use. Without a yes nothing is sent. "Do Not Track" and Global Privacy Control count as a no.
- No script of Google or TikTok runs on the page and no cookie is set. The page tells its own server one of seven names. The server passes it on.
- Never sent: photos, plans, lengths, room names, products somebody typed.

| step | GA4 | TikTok |
|---|---|---|
| arrival from a campaign | `campaign_landing` | `ViewContent` |
| scan started, scan done | `scan_start`, `scan_complete` | – |
| fit check, comparison | `fit_check`, `product_comparison` | – |
| offer seen, checkout started | `view_promotion`, `begin_checkout` | –, `InitiateCheckout` |
| paid (from the signed webhook only) | `purchase`, `transaction_id` = order | `CompletePayment`, `event_id` = order |
| report made, refund | `report_delivered`, `refund` | – |

TikTok gets an event only for a visitor who came with a `ttclid`, and only after the same yes.

Settings (Pages project, secrets): `GA4_ID`, `GA4_SECRET`, `TIKTOK_PIXEL`, `TIKTOK_TOKEN`. Each service works alone. A missing one is skipped.

## Links, one for each film

`https://pithami.pages.dev/el/?utm_source=tiktok&utm_medium=social&utm_campaign=<campaign>&utm_content=<film>`

| film | campaign | content |
|---|---|---|
| sofa that fits the wall but not the door | `room_check_01` | `sofa_door_a` |
| the same, other first two seconds | `room_check_01` | `sofa_door_b` |
| two sofas compared in one room | `room_check_01` | `two_sofas_a` |
| wardrobe under a low ceiling | `room_check_01` | `wardrobe_ceiling_a` |

Small letters, no names, no spaces. For Instagram and YouTube change only `utm_source`. No money goes into ads until the payment run in PAYMENTS.md is done and a real purchase shows up once, and only once, in both reports.

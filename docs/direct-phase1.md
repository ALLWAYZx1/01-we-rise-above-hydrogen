# DIRECT — Phase 1 implementation notes

Plan of record: `direct-selling-plan-of-record-2026-11-08` (workspace copy,
2026-11-08). This branch builds the Phase 1 scaffold on the Hydrogen front:
catalog snapshot in, Stripe Checkout + webhook shaped, Printful stubbed.
**Nothing in this branch can take a payment.** It is inert by construction
until the activation steps below are done by ALLWAYZ.

## What landed

| Piece | Path |
|---|---|
| Catalog snapshot (69 products / 918 variants, from the 2026-11-29 Printful sync pull of store 18826181) | `app/data/catalog-snapshot.json` |
| Typed snapshot loader + variant lookup | `app/lib/direct/catalog.ts` |
| Stripe Checkout session creation (REST, no SDK; server-side pricing from the snapshot) + webhook signature verification (WebCrypto HMAC) | `app/lib/direct/stripe.ts` |
| Printful fulfillment stub (rebuilds order lines from session metadata; submits nothing) | `app/lib/direct/printful.ts` |
| Checkout route — `POST /api/direct/checkout` | `app/routes/api.direct.checkout.tsx` |
| Webhook route — `POST /api/direct/webhook` | `app/routes/api.direct.webhook.tsx` |
| Env type additions (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PRINTFUL_API_TOKEN`, `PRINTFUL_STORE_ID`, `PUBLIC_DIRECT_BASE_URL`) | `app/lib/env.ts` |

## Design choices worth knowing

- **No Stripe SDK dependency.** The scaffold talks to `api.stripe.com`
  directly so this branch changes no dependency and no lockfile. If the
  lane grows (Payment Links, Tax, refunds), adopt the SDK then.
- **Prices are never client-supplied.** The checkout route accepts variant
  ids + quantities; amounts come from the snapshot on the server.
- **The paid session carries its own order.** Variant ids + quantities are
  written into the Checkout Session's `direct_items` metadata, so the
  webhook rebuilds the fulfillment order from Stripe's confirmed record —
  the only "paid" truth in the system (plan §3).
- **Snapshot ids.** Product `id` = Printful sync product id; variant `id` =
  the Shopify variant id from the sync pull (the join key to today's live
  catalog). The Printful *sync variant* id is **not** in the current pull —
  the snapshot generator must add it before the Phase 2 Printful POST can
  address items. This is the one known data gap in the scaffold.

## What lights it up (ALLWAYZ, in order)

1. Complete the Stripe activation form for PREZZUREVERSE (charges/payouts
   are disabled until then — no code change can substitute).
2. Set env in Oxygen: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
   (from a webhook endpoint registered in Stripe pointing at
   `/api/direct/webhook`), `PRINTFUL_API_TOKEN`, `PRINTFUL_STORE_ID`
   (`18826181`), optionally `PUBLIC_DIRECT_BASE_URL`.
3. Merge this PR and run the gated production deploy
   (`confirm_production=yes`) — deploy stays a manual, gated action.
4. Phase 1 gate from the plan: one test-mode order travels front →
   checkout → webhook → Printful test order with matching ids, then the
   live micro-order on ALLWAYZ's explicit go.

## Phase 2 remainder

- Printful Orders API POST (mapping incl. sync variant ids + recipient
  from the session's shipping details) + order-record persistence and
  webhook idempotency.
- Storefront parity: DIRECT product/cart surfaces reading the snapshot,
  policies, discount codes recreated as Stripe coupons.
- Printful store binding re-point (the WRA Printful store is type
  `shopify`; fulfillment must not depend on Shopify at cutover).

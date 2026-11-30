// ─────────────────────────────────────────────────────────────────────────
// DIRECT Phase 1 — Printful fulfillment (STUB).
//
// The webhook calls createPrintfulOrderFromSession() once Stripe
// confirms a real payment. In Phase 1 this is a deliberate stub: it
// rebuilds the order lines from the catalog snapshot and returns them
// as `pending` WITHOUT submitting anything to Printful.
//
// Phase 2 TODO (the Printful call):
//   POST https://api.printful.com/orders
//   Headers: Authorization: Bearer <PRINTFUL_API_TOKEN>,
//            X-PF-Store-Id: <PRINTFUL_STORE_ID> (18826181)
//   Body: recipient from the Checkout Session's shipping details,
//         items[] mapped from snapshot variants (variant_id = the
//         Printful sync variant id — note the snapshot's `id` is the
//         Shopify variant id; the sync-variant mapping must be added
//         to the snapshot generator before this call can be written).
//   Then persist the returned Printful order id against the Stripe
//   session id so every order traces end to end (plan of record §3).
//
// Printful write ops have never been exercised on this account; the
// plan of record gates production reliance on one verified test order.
// ─────────────────────────────────────────────────────────────────────────

import {findVariantById, type CatalogVariantMatch} from '~/lib/direct/catalog';
import type {CheckoutLineItemInput, DirectEnv} from '~/lib/direct/stripe';

export type PrintfulOrderLine = {
  productTitle: string;
  variantTitle: string;
  sku: string;
  quantity: number;
  retailPriceCents: number;
};

export type PrintfulOrderStub = {
  status: 'stub';
  stripeSessionId: string;
  lines: PrintfulOrderLine[];
  note: string;
};

export async function createPrintfulOrderFromSession(
  env: DirectEnv,
  session: {id: string; metadata?: Record<string, string> | null},
): Promise<PrintfulOrderStub> {
  void env; // Phase 2: PRINTFUL_API_TOKEN / PRINTFUL_STORE_ID are read here.

  const rawItems = session.metadata?.direct_items;
  if (!rawItems) {
    throw new Error(
      `Checkout session ${session.id} carries no direct_items metadata; ` +
        'refusing to build a fulfillment order from an untracked session.',
    );
  }

  const items = JSON.parse(rawItems) as CheckoutLineItemInput[];
  const lines: PrintfulOrderLine[] = items.map((item) => {
    const match: CatalogVariantMatch | undefined = findVariantById(item.variantId);
    if (!match) {
      throw new Error(`Unknown variant id in paid session: ${item.variantId}`);
    }
    return {
      productTitle: match.product.title,
      variantTitle: match.variant.title,
      sku: match.variant.sku,
      quantity: Math.max(1, Math.floor(item.quantity) || 1),
      retailPriceCents: match.variant.priceCents,
    };
  });

  // TODO(phase-2): submit these lines to the Printful Orders API (see
  // header), capture the Printful order id, and return it here.
  return {
    status: 'stub',
    stripeSessionId: session.id,
    lines,
    note: 'Phase 1 stub — no Printful order was submitted.',
  };
}

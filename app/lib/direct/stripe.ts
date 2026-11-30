// ─────────────────────────────────────────────────────────────────────────
// DIRECT Phase 1 — Stripe Checkout (server side, no SDK).
//
// Creates Stripe Checkout Sessions over Stripe's REST API using the
// secret key from the environment (STRIPE_SECRET_KEY). Prices are
// resolved server-side from the catalog snapshot — the client names
// variant ids and quantities only, never prices.
//
// INERT UNTIL ACTIVATION: the PREZZUREVERSE account's charges are
// disabled until ALLWAYZ completes Stripe's activation form, and this
// module throws DirectNotConfiguredError when STRIPE_SECRET_KEY is not
// set. Nothing here can charge anyone in its shipped state.
// ─────────────────────────────────────────────────────────────────────────

import {findVariantById} from '~/lib/direct/catalog';

export type DirectEnv = Record<string, string | undefined>;

export class DirectNotConfiguredError extends Error {
  constructor(missing: string) {
    super(
      `DIRECT checkout is not configured: ${missing} is not set. ` +
        'The lane stays inert until the Stripe activation form is complete ' +
        'and the key is present in the environment.',
    );
    this.name = 'DirectNotConfiguredError';
  }
}

export function requireStripeSecretKey(env: DirectEnv): string {
  const key = env.STRIPE_SECRET_KEY;
  if (!key) throw new DirectNotConfiguredError('STRIPE_SECRET_KEY');
  return key;
}

export type CheckoutLineItemInput = {
  variantId: string;
  quantity: number;
};

export type CheckoutSessionResult = {
  id: string;
  url: string;
};

const STRIPE_API_BASE = 'https://api.stripe.com/v1';

/**
 * Create a Stripe Checkout Session for snapshot line items.
 *
 * Line items are priced from the catalog snapshot. The ordered variant
 * ids + quantities ride in session metadata (`direct_items`, JSON) so
 * the webhook can rebuild the Printful order without trusting anything
 * the client sent after payment.
 */
export async function createDirectCheckoutSession(
  env: DirectEnv,
  items: CheckoutLineItemInput[],
  urls: {successUrl: string; cancelUrl: string},
): Promise<CheckoutSessionResult> {
  const secretKey = requireStripeSecretKey(env);
  if (!items.length) {
    throw new Error('DIRECT checkout requires at least one line item.');
  }

  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('success_url', urls.successUrl);
  form.set('cancel_url', urls.cancelUrl);

  items.forEach((item, index) => {
    const match = findVariantById(item.variantId);
    if (!match) {
      throw new Error(`Unknown variant id: ${item.variantId}`);
    }
    const quantity = Math.max(1, Math.floor(item.quantity) || 1);
    const base = `line_items[${index}]`;
    form.set(`${base}[quantity]`, String(quantity));
    form.set(`${base}[price_data][currency]`, 'usd');
    form.set(`${base}[price_data][unit_amount]`, String(match.variant.priceCents));
    form.set(
      `${base}[price_data][product_data][name]`,
      `${match.product.title} — ${match.variant.title}`,
    );
    form.set(`${base}[price_data][product_data][metadata][variant_id]`, match.variant.id);
    form.set(`${base}[price_data][product_data][metadata][sku]`, match.variant.sku);
  });

  form.set(
    'metadata[direct_items]',
    JSON.stringify(
      items.map((item) => ({variantId: item.variantId, quantity: item.quantity})),
    ),
  );
  form.set('metadata[direct_source]', 'hydrogen-snapshot');

  const response = await fetch(`${STRIPE_API_BASE}/checkout/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  const payload = (await response.json().catch(() => null)) as {
    id?: string;
    url?: string;
    error?: {message?: string};
  } | null;

  if (!response.ok || !payload?.id || !payload?.url) {
    throw new Error(
      payload?.error?.message ??
        `Stripe Checkout session creation failed (HTTP ${response.status}).`,
    );
  }
  return {id: payload.id, url: payload.url};
}

// ─────────────────────────────────────────────────────────────────────────
// Webhook signature verification (Stripe-Signature, HMAC-SHA256,
// WebCrypto so it runs unchanged on Oxygen/workerd). Verifies against
// STRIPE_WEBHOOK_SECRET from the environment. A 5-minute tolerance
// window matches Stripe's own default.
// ─────────────────────────────────────────────────────────────────────────

const SIGNATURE_TOLERANCE_SECONDS = 300;

export async function verifyStripeSignature(
  payload: string,
  signatureHeader: string | null,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!signatureHeader) return false;

  let timestamp: string | undefined;
  const signatures: string[] = [];
  for (const part of signatureHeader.split(',')) {
    const [key, value] = part.split('=');
    if (key === 't') timestamp = value;
    if (key === 'v1' && value) signatures.push(value);
  }
  if (!timestamp || !signatures.length) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) return false;
  if (Math.abs(nowSeconds - timestampSeconds) > SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    encoder.encode(`${timestamp}.${payload}`),
  );
  const expected = Array.from(new Uint8Array(mac))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  return signatures.some((signature) => timingSafeEqual(signature, expected));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

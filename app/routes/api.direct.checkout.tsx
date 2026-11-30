import type {Route} from './+types/api.direct.checkout';
import {legacyContext} from '~/lib/context';
import {
  createDirectCheckoutSession,
  DirectNotConfiguredError,
  type CheckoutLineItemInput,
} from '~/lib/direct/stripe';

// ─────────────────────────────────────────────────────────────────────────
// DIRECT Phase 1 — checkout route (POST /api/direct/checkout).
//
// Accepts JSON {items: [{variantId, quantity}]} priced server-side
// from the catalog snapshot, creates a Stripe Checkout Session, and
// returns {id, url} for the client to redirect to.
//
// INERT UNTIL ACTIVATION: with STRIPE_SECRET_KEY unset (and until the
// PREZZUREVERSE activation form is complete on Stripe's side) this
// returns 503 and no session can be created. No key is hardcoded; the
// secret comes from the environment only.
// ─────────────────────────────────────────────────────────────────────────

type CheckoutRequest = {
  items?: CheckoutLineItemInput[];
};

function jsonError(status: number, message: string) {
  return Response.json({checkout: null, errors: [{message}]}, {status});
}

export async function action({context, request}: Route.ActionArgs) {
  const body = (await request.json().catch(() => null)) as CheckoutRequest | null;
  if (!body?.items?.length) {
    return jsonError(400, 'DIRECT checkout requests must include line items.');
  }

  const env = legacyContext(context).env;
  const origin = env.PUBLIC_DIRECT_BASE_URL ?? new URL(request.url).origin;

  try {
    const session = await createDirectCheckoutSession(env, body.items, {
      successUrl: `${origin}/direct/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/direct/cancelled`,
    });
    return Response.json({checkout: session, errors: []});
  } catch (error) {
    if (error instanceof DirectNotConfiguredError) {
      return jsonError(503, error.message);
    }
    return jsonError(
      500,
      error instanceof Error ? error.message : 'DIRECT checkout failed.',
    );
  }
}

export function loader() {
  return jsonError(405, 'Method not allowed.');
}

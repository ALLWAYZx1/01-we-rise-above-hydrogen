import type {Route} from './+types/api.direct.webhook';
import {legacyContext} from '~/lib/context';
import {createPrintfulOrderFromSession} from '~/lib/direct/printful';
import {verifyStripeSignature} from '~/lib/direct/stripe';

// ─────────────────────────────────────────────────────────────────────────
// DIRECT Phase 1 — Stripe webhook (POST /api/direct/webhook).
//
// Verifies the Stripe-Signature header against STRIPE_WEBHOOK_SECRET,
// and on `checkout.session.completed` hands the paid session to the
// Printful fulfillment module. A "paid" state exists only when Stripe
// confirms it here — there is no manual mark-paid path (plan of
// record §3).
//
// INERT UNTIL ACTIVATION: with STRIPE_WEBHOOK_SECRET unset the route
// answers 503, and the Printful side is a Phase 1 stub that submits
// nothing (see ~/lib/direct/printful).
// ─────────────────────────────────────────────────────────────────────────

type StripeEvent = {
  type?: string;
  data?: {
    object?: {
      id: string;
      metadata?: Record<string, string> | null;
    };
  };
};

export async function action({context, request}: Route.ActionArgs) {
  const env = legacyContext(context).env;
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return Response.json(
      {received: false, error: 'DIRECT webhook is not configured.'},
      {status: 503},
    );
  }

  const payload = await request.text();
  const verified = await verifyStripeSignature(
    payload,
    request.headers.get('stripe-signature'),
    webhookSecret,
  );
  if (!verified) {
    return Response.json(
      {received: false, error: 'Signature verification failed.'},
      {status: 400},
    );
  }

  const event = JSON.parse(payload) as StripeEvent;

  if (event.type === 'checkout.session.completed' && event.data?.object) {
    // TODO(phase-2): persist the order record (Stripe session id,
    // payment id, buyer, lines) in DIRECT's own store before handing
    // off to fulfillment, and make this handler idempotent on the
    // session id — Stripe retries webhooks.
    const result = await createPrintfulOrderFromSession(env, event.data.object);
    console.log('[direct] checkout.session.completed', JSON.stringify(result));
  }

  return Response.json({received: true});
}

export function loader() {
  return Response.json({received: false, error: 'Method not allowed.'}, {status: 405});
}

import {Link} from 'react-router';

export function meta() {
  return [{title: 'Order received | We Rise Above'}];
}

// DIRECT checkout success landing (Stripe success_url target:
// /direct/success?session_id={CHECKOUT_SESSION_ID}). Payment truth
// comes from the Stripe webhook, never from this page.
export default function DirectSuccess() {
  return (
    <main>
      <h1>Order received</h1>
      <p>
        Thank you for rising with us. Your payment is being confirmed and a
        receipt will be emailed to you.
      </p>
      <p>
        <Link to="/">Continue shopping</Link>
      </p>
    </main>
  );
}

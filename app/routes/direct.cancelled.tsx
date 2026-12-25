import {Link} from 'react-router';

export function meta() {
  return [{title: 'Checkout cancelled | We Rise Above'}];
}

// DIRECT checkout cancel landing (Stripe cancel_url target:
// /direct/cancelled). No charge was made.
export default function DirectCancelled() {
  return (
    <main>
      <h1>Checkout cancelled</h1>
      <p>No charge was made. Your pieces are still here when you are ready.</p>
      <p>
        <Link to="/">Continue shopping</Link>
      </p>
    </main>
  );
}

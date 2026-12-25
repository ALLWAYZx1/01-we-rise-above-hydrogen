import {redirect} from 'react-router';
import type {Route} from './+types/($locale).discount.$code';
import {legacyContext} from '~/lib/context';
import {safeInternalRedirectPath} from '~/lib/safe-internal-redirect';

/**
 * Automatically applies a discount found on the url
 * If a cart exists it's updated with the discount, otherwise a cart is created with the discount already applied
 *
 * @example
 * Example path applying a discount and optional redirecting (defaults to the home page)
 * ```js
 * /discount/FREESHIPPING?redirect=/products
 *
 * ```
 */
export async function loader({request, context, params}: Route.LoaderArgs) {
  const {cart} = legacyContext(context);
  const {code} = params;

  const url = new URL(request.url);
  const searchParams = new URLSearchParams(url.search);
  const redirectParam = safeInternalRedirectPath(
    searchParams.get('redirect') || searchParams.get('return_to'),
    url.origin,
  );

  searchParams.delete('redirect');
  searchParams.delete('return_to');

  const target = new URL(redirectParam, url.origin);
  for (const [key, value] of searchParams) target.searchParams.append(key, value);
  const redirectUrl = `${target.pathname}${target.search}${target.hash}`;

  if (!code) {
    return redirect(redirectUrl);
  }

  const result = await cart.updateDiscountCodes([code]);
  const headers = cart.setCartId(result.cart.id);

  // Using set-cookie on a 303 redirect will not work if the domain origin have port number (:3000)
  // If there is no cart id and a new cart id is created in the progress, it will not be set in the cookie
  // on localhost:3000
  return redirect(redirectUrl, {
    status: 303,
    headers,
  });
}

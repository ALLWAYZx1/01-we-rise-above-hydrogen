import {createContentSecurityPolicy} from '@shopify/hydrogen';
import {isbot} from 'isbot';
import {renderToReadableStream} from 'react-dom/server';
import {ServerRouter, type EntryContext, type RouterContextProvider} from 'react-router';

import {NonceProvider} from '~/lib/csp';
import {datadogCspHosts, getDatadogRumConfig} from '~/lib/datadog';
import {envContext} from '~/lib/env';
import {getMockShopDomain, getStoreDomain, shouldUseMockShop} from '~/lib/shop';

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  reactRouterContext: EntryContext,
  context: RouterContextProvider,
) {
  const env = context.get(envContext);

  // IMPORTANT: in Hydrogen 2026.10, custom directive arrays EXTEND that
  // directive's defaults (Shopify domains, 'self', nonce/'unsafe-inline'
  // fallbacks); they replace only defaults that are solely 'none'. The arrays
  // below are the ones this template has always shipped: preserve 'self',
  // data:, blob:, and https://cdn.shopify.com in imgSrc. Add third-party hosts
  // only when the matching integration is enabled.
  const datadogHosts = datadogCspHosts(getDatadogRumConfig(env));
  const csp = createContentSecurityPolicy({
    shop: {
      storeDomain: shouldUseMockShop(env) ? getMockShopDomain(env) : getStoreDomain(env),
      checkoutDomain: env.PUBLIC_CHECKOUT_DOMAIN,
    },
    directives: {
      // Phase 4 analytics hosts: Google Analytics (gtag) + Meta pixel,
      // matching the vendor tags AnalyticsScripts renders in the root
      // document. imgSrc/connectSrc cover their beacon endpoints.
      scriptSrc: [
        "'self'",
        'https://cdn.shopify.com',
        'https://www.googletagmanager.com',
        'https://connect.facebook.net',
        ...datadogHosts.scriptSrc,
      ],
      imgSrc: [
        "'self'",
        'data:',
        'blob:',
        'https://cdn.shopify.com',
        'https://www.facebook.com',
        'https://www.google-analytics.com',
      ],
      connectSrc: [
        'https://www.google-analytics.com',
        'https://region1.google-analytics.com',
        'https://www.facebook.com',
        'https://connect.facebook.net',
        // Meta Conversions API gateway hosts. The browser was observed
        // posting events to these on 2026-12-01 and the CSP blocked both
        // (connect-src), so gateway-routed events never left the page.
        'https://mpc2-prod-29-is5qn1632q-uc.a.run.app',
        'https://01-a08c039bf534f3994cafce6dc91b4.ecs.us-west-2.on.aws',
        ...datadogHosts.connectSrc,
      ],
    },
  });

  const body = await renderToReadableStream(
    <NonceProvider value={csp.nonce}>
      <ServerRouter context={reactRouterContext} url={request.url} nonce={csp.nonce} />
    </NonceProvider>,
    {
      nonce: csp.nonce,
      signal: request.signal,
      onError(error) {
        console.error(error);
        responseStatusCode = 500;
      },
    },
  );

  if (isbot(request.headers.get('user-agent'))) {
    await body.allReady;
  }

  responseHeaders.set('Content-Type', 'text/html');
  csp.applyResponseHeaders(responseHeaders);

  // Shop channel killed 2026-12-24 (ALLWAYZ order): Hydrogen's CSP
  // defaults inject shop.app/shop.com into frame-src/connect-src via
  // the shop config, and custom directive arrays extend rather than
  // replace those defaults, so strip the two Shop hosts from the
  // emitted header. Shopify checkout domains are untouched.
  const cspHeader = responseHeaders.get('Content-Security-Policy');
  if (cspHeader) {
    responseHeaders.set(
      'Content-Security-Policy',
      cspHeader.replace(/\shttps:\/\/shop\.(?:app|com)\b/g, ''),
    );
  }

  return new Response(body, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}

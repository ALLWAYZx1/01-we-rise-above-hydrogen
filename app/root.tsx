import {handleShopifyRedirects, handleShopifyRoutes} from '@shopify/hydrogen';
import {
  Outlet,
  useRouteError,
  isRouteErrorResponse,
  type ShouldRevalidateFunction,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from 'react-router';
import type {Route} from './+types/root';

import {
  FOOTER_QUERY,
  HEADER_QUERY,
  type FooterQuery,
  type HeaderQuery,
} from '~/lib/fragments';
import {PageLayout} from './components/PageLayout';
import {
  Analytics,
  AnalyticsScripts,
  DEFAULT_GA_MEASUREMENT_ID,
  DEFAULT_META_PIXEL_ID,
} from '~/lib/analytics';
import {cartHandlers} from '~/lib/cart-handlers';
import {useNonce} from '~/lib/csp';
import {
  createRequestCustomerAccount,
  customerAccountContext,
} from '~/lib/customer-account';
import {DatadogRumScripts, getDatadogRumConfig} from '~/lib/datadog';
import {envContext} from '~/lib/env';
import {cacheContext, waitUntilContext} from '~/lib/worker-context';
import {createRequestStorefrontClient, storefrontClientContext} from '~/lib/storefront';
import {getLocaleFromRequest} from '~/lib/i18n';
import {routeTemplates} from '~/lib/route-templates';
import {toRoutedRequest} from '~/lib/routed-request';
import {getStoreDomain} from '~/lib/shop';
import {ORGANIZATION_WEBSITE_JSON_LD, serializeJsonLd} from '~/lib/seo';
import {
  createLegacyCart,
  createLegacyCustomerAccount,
  createLegacyStorefront,
  legacyContext,
  setLegacyContext,
} from '~/lib/context';
import {
  createEphemeralSessionManager,
  createRequestSessionManager,
} from '~/lib/session';
import resetStyles from '~/styles/reset.css?url';
import appStyles from '~/styles/app.css?url';
import cosmicStyles from '~/styles/cosmic.css?url';
import wraCommerceStyles from '~/styles/wra-commerce.css?url';
import tailwindCss from '~/styles/tailwind.css?url';

// Root middleware (2026.10 pattern, modeled on repo 06): builds the
// request's Storefront client, answers Shopify's own routes
// (/api/cart and — when Customer Accounts are configured —
// /account/login|logout|authorize|refresh) through the registered
// server handlers, publishes the typed context handles, and — until
// Phase 3 finishes the port — attaches the legacy context properties
// (storefront / cart / customerAccount / env) that existing loaders and
// components still read. See ~/lib/context for the bridge contract and
// its deletion schedule (Phase 3).
export const middleware: Route.MiddlewareFunction[] = [
  async ({context, request: rawRequest, url}, next) => {
    const request = toRoutedRequest(rawRequest, url);
    const env = context.get(envContext);
    const storefrontClient = createRequestStorefrontClient(
      request,
      env,
      context.get(cacheContext),
      context.get(waitUntilContext),
    );
    const requestContext = storefrontClient.requestContext;

    const customerAccount = await createRequestCustomerAccount(
      request,
      env,
      requestContext,
    );
    const sessionManager =
      customerAccount?.customerAccount.sessionManager ??
      (env.SESSION_SECRET
        ? await createRequestSessionManager(request, env.SESSION_SECRET)
        : createEphemeralSessionManager(request));

    const shopifyRoute = await handleShopifyRoutes({
      request,
      requestContext,
      sessionManager,
      storefrontClient,
      routeTemplates,
      handlers: customerAccount
        ? [cartHandlers, customerAccount.handlers]
        : [cartHandlers],
    });
    if (shopifyRoute) return shopifyRoute;

    context.set(storefrontClientContext, storefrontClient);
    context.set(
      customerAccountContext,
      customerAccount?.customerAccount ?? null,
    );

    const i18n = getLocaleFromRequest(request);
    setLegacyContext(context, {
      storefront: createLegacyStorefront(storefrontClient, i18n),
      cart: createLegacyCart({storefrontClient, request}),
      customerAccount: createLegacyCustomerAccount({
        i18n,
        request,
        context,
        customerAccount: customerAccount?.customerAccount ?? null,
      }),
      env,
    });

    const response = await next();
    const commitHeaders = await sessionManager.commit?.();
    if (commitHeaders) {
      for (const [name, value] of new Headers(commitHeaders).entries()) {
        response.headers.append(name, value);
      }
    }
    // Gap 4 (decided in Phase 2): the classic shell's storefrontRedirect
    // has no 2026.10 equivalent; Shopify-managed redirects are honored
    // here instead — on a 404, handleShopifyRedirects looks the path up
    // against the store's URL redirects (and Shopify's default resource
    // paths, via the route templates) before the 404 stands.
    if (response.status === 404) {
      const redirect = await handleShopifyRedirects({
        request,
        storefrontClient,
        routeTemplates,
      });
      if (redirect) return redirect;
    }
    requestContext.applyResponseHeaders(response.headers);
    return response;
  },
];

export const shouldRevalidate: ShouldRevalidateFunction = ({formMethod, currentUrl, nextUrl}) => {
  // revalidate when a mutation is performed e.g add to cart, login...
  if (formMethod && formMethod !== 'GET') return true;
  // revalidate when manually revalidating via useRevalidator
  if (currentUrl.toString() === nextUrl.toString()) return true;

  return false;
};

export function links() {
  return [
    {rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg'},
    {
      rel: 'preconnect',
      href: 'https://cdn.shopify.com',
    },
    {
      rel: 'preconnect',
      href: 'https://shop.app',
    },
  ];
}

export function meta() {
  return [
    {title: 'We Rise Above'},
    {
      name: 'description',
      content:
        'Independent streetwear from We Rise Above. No final form.',
    },
    {property: 'og:title', content: 'We Rise Above'},
    {
      property: 'og:description',
      content:
        'Independent streetwear from We Rise Above. No final form.',
    },
    {property: 'og:type', content: 'website'},
    {name: 'twitter:card', content: 'summary_large_image'},
  ];
}

export async function loader(args: Route.LoaderArgs) {
  // Start fetching non-critical data without blocking time to first byte
  const deferredData = loadDeferredData(args);

  // Await the critical data required to render initial state of the page
  const criticalData = await loadCriticalData(args);

  return {...deferredData, ...criticalData};
}

/**
 * Load data necessary for rendering content above the fold. This is the critical data
 * needed to render the page. If it's unavailable, the whole page should 400 or 500 error.
 */
async function loadCriticalData({context}: Route.LoaderArgs) {
  const legacy = legacyContext(context);
  const [header] = await Promise.all([
    legacy.storefront.query<HeaderQuery>(HEADER_QUERY, {
      cache: legacy.storefront.CacheLong(),
      variables: {headerMenuHandle: 'main-menu'}, // Adjust to your header menu handle
    }),
    // Add other queries here, so that they are loaded in parallel
  ]);

  return {header};
}

/**
 * Load data for rendering content below the fold. This data is deferred and will be
 * fetched after the initial page load. If it's unavailable, then it should still lead to
 * 400 or 500 errors, it just won't block the page from rendering
 */
function loadDeferredData({context}: Route.LoaderArgs) {
  const legacy = legacyContext(context);
  // Put any loaders here that are not critical
  const cart = legacy.cart.get();

  // Deferred: Promise for the login state (PageLayout awaits it).
  const isLoggedIn = legacy.customerAccount.isLoggedIn();

  // Deferred: Promise for Footer Query.
  const footer = legacy.storefront
    .query<FooterQuery>(FOOTER_QUERY, {
      cache: legacy.storefront.CacheLong(),
      variables: {footerMenuHandle: 'footer'}, // Adjust to your footer menu handle
    })
    .catch((error: unknown) => {
      // Log query errors, but don't throw them so the page can still render
      console.error(error);
      return null;
    });
  return {
    cart,
    footer,
    isLoggedIn,
    publicStoreDomain: legacy.env.PUBLIC_STORE_DOMAIN ?? getStoreDomain(legacy.env),
    // Phase 4 analytics wiring: env overrides win, an explicitly empty
    // env value disables the tag, otherwise the store's public tag IDs
    // (~/lib/analytics) apply.
    datadog: getDatadogRumConfig(legacy.env),
    analytics: {
      gaId: legacy.env.PUBLIC_GA_MEASUREMENT_ID ?? DEFAULT_GA_MEASUREMENT_ID,
      metaPixelId: legacy.env.PUBLIC_META_PIXEL_ID ?? DEFAULT_META_PIXEL_ID,
    },
  };
}

export function Layout({children}: {children?: React.ReactNode}) {
  const nonce = useNonce();
  const rootData = useRouteLoaderData<RootLoader>('root');

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="stylesheet" href={tailwindCss} />
        <link rel="stylesheet" href={resetStyles} />
        <link rel="stylesheet" href={appStyles} />
        <link rel="stylesheet" href={cosmicStyles} />
        <link rel="stylesheet" href={wraCommerceStyles} />
        <Meta />
        <Links />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{__html: serializeJsonLd(ORGANIZATION_WEBSITE_JSON_LD)}}
        />
      </head>
      <body>
        {/* Phase 4 analytics: GA + Meta vendor tags (IDs resolved by the
            root loader, env-gated). The event bus itself is provided by
            Analytics.Provider in the App component below. */}
        <DatadogRumScripts config={rootData?.datadog} nonce={nonce} />
        <AnalyticsScripts
          gaId={rootData?.analytics?.gaId}
          metaPixelId={rootData?.analytics?.metaPixelId}
          nonce={nonce}
        />
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  const data = useRouteLoaderData<RootLoader>('root');

  if (!data) {
    return <Outlet />;
  }

  return (
    <Analytics.Provider shop={data.header?.shop}>
      <PageLayout {...data}>
        <Outlet />
      </PageLayout>
    </Analytics.Provider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  let errorMessage = 'Unknown error';
  let errorStatus = 500;

  if (isRouteErrorResponse(error)) {
    errorMessage = error?.data?.message ?? error.data;
    errorStatus = error.status;
  } else if (error instanceof Error) {
    errorMessage = error.message;
  }

  return (
    <div className="route-error">
      <h1>Oops</h1>
      <h2>{errorStatus}</h2>
      {errorMessage && (
        <fieldset>
          <pre>{errorMessage}</pre>
        </fieldset>
      )}
      <a href="/">Go back home</a>
    </div>
  );
}

type RootLoader = typeof loader;

import {redirect, useLoaderData} from 'react-router';
import type {Route} from './+types/($locale).collections.$handle';
import {Analytics} from '~/lib/analytics';
import {getPaginationVariables} from '~/lib/pagination';
import {PaginatedResourceSection} from '~/components/PaginatedResourceSection';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {ProductItem} from '~/components/ProductItem';
import type {ProductItemFragment} from 'storefrontapi.generated';
import {legacyContext} from '~/lib/context';
import {canonicalLink, serializeJsonLd, WRA_SITE_URL} from '~/lib/seo';
import type {Collection, PageInfo} from '@shopify/hydrogen/storefront-api-types';

export const meta: Route.MetaFunction = ({loaderData: data}) => {
  const collection = data?.collection;
  const title =
    collection?.seo?.title ??
    `We Rise Above | ${collection?.title ?? ''} Collection`;
  const description =
    collection?.seo?.description ?? collection?.description ?? '';
  const url = `${WRA_SITE_URL}/collections/${collection?.handle ?? ''}`;
  const image = collection?.image?.url;
  // SEO Phase 2 (2026-12-03): absolute canonical + per-collection Open
  // Graph / Twitter cards (previously root defaults on every shelf).
  return [
    {title},
    {
      name: 'description',
      content: description,
    },
    canonicalLink(url),
    {property: 'og:type', content: 'website'},
    {property: 'og:title', content: title},
    {property: 'og:description', content: description},
    {property: 'og:url', content: url},
    ...(image ? [{property: 'og:image', content: image}] : []),
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: title},
    {name: 'twitter:description', content: description},
    ...(image ? [{name: 'twitter:image', content: image}] : []),
  ];
};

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
async function loadCriticalData({context, params, request}: Route.LoaderArgs) {
  const {handle} = params;
  const {storefront} = legacyContext(context);
  const paginationVariables = getPaginationVariables(request, {
    pageBy: 8,
  });

  if (!handle) {
    throw redirect('/collections');
  }

  // Fix-on-find 2026-12-18: campaign copy/external links have pointed
  // at drop handles that were never created in Shopify (404 on the
  // main CTA path). The live shelf is /collections/all (verified 200;
  // the-exclusive-drop/exclusive-drop/grand-opening verified 404).
  // Redirect the dead aliases permanently so no bookmark, share, or
  // stale link can land on "Collection not found" again.
  const DEAD_DROP_ALIASES = new Set([
    'the-exclusive-drop',
    'exclusive-drop',
    'grand-opening',
  ]);
  if (DEAD_DROP_ALIASES.has(handle)) {
    throw redirect('/collections/all', 301);
  }

  const [{collection}] = await Promise.all([
    storefront.query<{collection: (Omit<Collection, 'products'> & {products: {nodes: ProductItemFragment[]; pageInfo: PageInfo}}) | null}>(COLLECTION_QUERY, {
      variables: {handle, ...paginationVariables},
      // Add other queries here, so that they are loaded in parallel
    }),
  ]);

  if (!collection) {
    throw new Response(`Collection ${handle} not found`, {
      status: 404,
    });
  }

  // The API handle might be localized, so redirect to the localized handle
  redirectIfHandleIsLocalized(request, {handle, data: collection});

  return {
    collection,
  };
}

/**
 * Load data for rendering content below the fold. This data is deferred and will be
 * fetched after the initial page load. If it's unavailable, the page should still 200.
 * Make sure to not throw any errors here, as it will cause the page to 500.
 */
function loadDeferredData({context}: Route.LoaderArgs) {
  return {};
}

export default function Collection() {
  const {collection} = useLoaderData<typeof loader>();

  // SEO Phase 2 (2026-12-03): BreadcrumbList + ItemList JSON-LD —
  // neither existed on collection pages (or anywhere on the site).
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${WRA_SITE_URL}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Collections',
        item: `${WRA_SITE_URL}/collections`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: collection.title,
        item: `${WRA_SITE_URL}/collections/${collection.handle}`,
      },
    ],
  };
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: collection.title,
    itemListElement: (collection.products?.nodes ?? []).map(
      (product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: product.title,
        url: `${WRA_SITE_URL}/products/${product.handle}`,
      }),
    ),
  };

  return (
    <div className="collection">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: serializeJsonLd(breadcrumbJsonLd)}}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: serializeJsonLd(itemListJsonLd)}}
      />
      <header className="shelf-mast">
        <p className="shelf-kicker">We Rise Above</p>
        <h1>{collection.title}</h1>
        <p className="shelf-canon">Pressure builds. We rise. No final form.</p>
        {collection.description ? (
          <p className="collection-description">{collection.description}</p>
        ) : null}
      </header>
      <PaginatedResourceSection<ProductItemFragment>
        connection={collection.products}
        resourcesClassName="products-grid"
      >
        {({node: product, index}) => (
          <ProductItem
            key={product.id}
            product={product}
            loading={index < 8 ? 'eager' : undefined}
          />
        )}
      </PaginatedResourceSection>
      <Analytics.CollectionView
        data={{
          collection: {
            id: collection.id,
            handle: collection.handle,
          },
        }}
      />
    </div>
  );
}

const PRODUCT_ITEM_FRAGMENT = `#graphql
  fragment MoneyProductItem on MoneyV2 {
    amount
    currencyCode
  }
  fragment ProductItem on Product {
    id
    handle
    title
    description
    featuredImage {
      id
      altText
      url
      width
      height
    }
    media(first: 10) {
      nodes {
        __typename
        ... on MediaImage {
          image {
            id
            altText
            url
            width
            height
          }
        }
      }
    }
    priceRange {
      minVariantPrice {
        ...MoneyProductItem
      }
      maxVariantPrice {
        ...MoneyProductItem
      }
    }
  }
` as const;

// NOTE: https://shopify.dev/docs/api/storefront/2022-04/objects/collection
const COLLECTION_QUERY = `#graphql
  ${PRODUCT_ITEM_FRAGMENT}
  query Collection(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      handle
      title
      description
      image {
        url
      }
      seo {
        title
        description
      }
      products(
        first: $first,
        last: $last,
        before: $startCursor,
        after: $endCursor
      ) {
        nodes {
          ...ProductItem
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          endCursor
          startCursor
        }
      }
    }
  }
` as const;


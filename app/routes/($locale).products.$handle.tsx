import {Suspense} from 'react';
import {Await, redirect, useLoaderData} from 'react-router';
import type {Route} from './+types/($locale).products.$handle';
import {getSelectedProductOptions} from '@shopify/hydrogen';
import {useOptimisticVariant, getProductOptions, getAdjacentAndFirstAvailableVariants, useSelectedOptionInUrlParam} from '~/lib/legacy-components';
import type {ProductQuery, ProductRecommendationsQuery} from 'storefrontapi.generated';
import {Analytics} from '~/lib/analytics';
import {ProductPrice} from '~/components/ProductPrice';
import {ProductImage} from '~/components/ProductImage';
import {ProductForm} from '~/components/ProductForm';
import {ProductItem} from '~/components/ProductItem';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {legacyContext} from '~/lib/context';
import {canonicalLink, serializeJsonLd, WRA_SITE_URL} from '~/lib/seo';

// Renamed product handles (verified against live sitemap 2026-12-15):
// old URLs indexed/linked externally 404ed. 301 to current handle.
const LEGACY_PRODUCT_REDIRECTS: Record<string, string> = {
  'angels-demons-miraculous-ladybug-hoodie':
    'angels-and-demons-hoodie-unisex-gothic-streetwear',
  'rise-light-overcome-evil-allwayz-unisex-hoodie':
    'rise-light-purpose-hoodie-motivational-streetwear',
  'contained-oversized-hoodie':
    'contained-oversized-hoodie-with-relaxed-streetwear-fit',
};

type ProductMediaImage = {
  id: string;
  altText: string | null | undefined;
  url: string;
  width: number | null | undefined;
  height: number | null | undefined;
};

function isMediaImageNode(
  node: unknown,
): node is {__typename: 'MediaImage'; image: ProductMediaImage | null} {
  if (typeof node !== 'object' || node === null) return false;
  if (!('__typename' in node) || node.__typename !== 'MediaImage') return false;
  if (!('image' in node)) return false;
  if (node.image === null) return true;
  if (typeof node.image !== 'object' || node.image === null) return false;

  return (
    'id' in node.image &&
    typeof node.image.id === 'string' &&
    'url' in node.image &&
    typeof node.image.url === 'string'
  );
}

export const meta: Route.MetaFunction = ({loaderData: data}) => {
  const product = data?.product;
  const title =
    product?.seo?.title ??
    (product ? `${product.title} | We Rise Above` : 'We Rise Above');
  const description =
    product?.seo?.description ?? product?.description ?? '';
  const url = `${WRA_SITE_URL}/products/${product?.handle ?? ''}`;
  const image = product?.selectedOrFirstAvailableVariant?.image?.url;
  // SEO Phase 2 (2026-12-03): absolute canonical + per-product Open
  // Graph / Twitter cards. Previously product pages fell back to the
  // root defaults (no product name, no product image on shares).
  return [
    {title},
    {
      name: 'description',
      content: description,
    },
    canonicalLink(url),
    {property: 'og:type', content: 'product'},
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

  // "You may also like" — starts only once the product (and its id) is
  // known, but is NOT awaited: it streams in below the fold so moving
  // product → product never waits on it, and a failed recommendations
  // call resolves to an empty list and renders nothing (2026-11-25,
  // ALLWAYZ's order: product pages need the rail; the flow between
  // products has to stay smooth).
  const recommendations = legacyContext(args.context)
    .storefront.query<ProductRecommendationsQuery>(
      PRODUCT_RECOMMENDATIONS_QUERY,
      {variables: {productId: criticalData.product.id}},
    )
    .then(
      ({productRecommendations}) => productRecommendations ?? [],
      () => [] as ProductRecommendationsQuery['productRecommendations'],
    );

  return {...deferredData, ...criticalData, recommendations};
}

/**
 * Load data necessary for rendering content above the fold. This is the critical data
 * needed to render the page. If it's unavailable, the whole page should 400 or 500 error.
 */
async function loadCriticalData({context, params, request}: Route.LoaderArgs) {
  const {handle} = params;
  const {storefront} = legacyContext(context);

  if (!handle) {
    throw new Error('Expected product handle to be defined');
  }

  const legacyTarget = LEGACY_PRODUCT_REDIRECTS[handle];
  if (legacyTarget) {
    throw redirect(`/products/${legacyTarget}`, 301);
  }

  const [{product}] = await Promise.all([
    storefront.query<ProductQuery>(PRODUCT_QUERY, {
      variables: {handle, selectedOptions: getSelectedProductOptions({searchParams: new URL(request.url).searchParams})},
    }),
    // Add other queries here, so that they are loaded in parallel
  ]);

  if (!product?.id) {
    throw new Response(null, {status: 404});
  }

  // The API handle might be localized, so redirect to the localized handle
  redirectIfHandleIsLocalized(request, {handle, data: product});

  return {
    product,
  };
}

/**
 * Load data for rendering content below the fold. This data is deferred and will be
 * fetched after the initial page load. If it's unavailable, the page should still 200.
 * Make sure to not throw any errors here, as it will cause the page to 500.
 */
function loadDeferredData({context, params}: Route.LoaderArgs) {
  // Put any API calls that is not critical to be available on first page render
  // For example: product reviews, product recommendations, social feeds.

  return {};
}

export default function Product() {
  const {product, recommendations} = useLoaderData<typeof loader>();

  // Optimistically selects a variant with given available variant information
  const selectedVariant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );

  // Sets the search param to the selected variant without navigation
  // only when no search params are set in the url
  useSelectedOptionInUrlParam(selectedVariant.selectedOptions);

  // Get the product options array
  const productOptions = getProductOptions({
    ...product,
    selectedOrFirstAvailableVariant: selectedVariant,
  });

  const {title, descriptionHtml} = product;

  // Hover back view (ALLWAYZ, 2026-12-16): the product page showed only
  // the selected variant image with no way to see the back. Mirror the
  // card logic in ProductItem: compare by URL, never id, prefer a
  // back-named image; among candidates prefer the filename most similar
  // to the selected variant image so the back matches the chosen color.
  const mediaImages = (product.media?.nodes ?? []).flatMap((node) =>
    isMediaImageNode(node) && node.image ? [node.image] : [],
  );
  const distinctImages = mediaImages.filter(
    (media) => media.url !== selectedVariant?.image?.url,
  );
  const backCandidates = distinctImages.filter((media) =>
    /back/i.test(`${media.url} ${media.altText ?? ''}`),
  );
  const fileTokens = (url: string) =>
    new Set(
      (url.split('/').pop() ?? '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token && token !== 'back' && token !== 'front'),
    );
  const selectedTokens = fileTokens(selectedVariant?.image?.url ?? '');
  const similarity = (url: string) =>
    [...fileTokens(url)].filter((token) => selectedTokens.has(token)).length;
  const backImage = [...(backCandidates.length ? backCandidates : distinctImages)]
    .sort((a, b) => similarity(b.url) - similarity(a.url))[0];

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description || undefined,
    sku: selectedVariant?.sku || undefined,
    image: selectedVariant?.image?.url || undefined,
    brand: {
      '@type': 'Brand',
      name: 'We Rise Above',
    },
    offers: selectedVariant?.price
      ? {
          '@type': 'Offer',
          url: `${WRA_SITE_URL}/products/${product.handle}`,
          price: selectedVariant.price.amount,
          priceCurrency: selectedVariant.price.currencyCode,
          availability: selectedVariant.availableForSale
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        }
      : undefined,
  };

  // SEO Phase 2 (2026-12-03): BreadcrumbList — Home / Collections /
  // this product. No BreadcrumbList existed anywhere on the site.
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
        name: product.title,
        item: `${WRA_SITE_URL}/products/${product.handle}`,
      },
    ],
  };

  return (
    <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{__html: serializeJsonLd(productJsonLd)}}
    />
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{__html: serializeJsonLd(breadcrumbJsonLd)}}
    />
    <div className="product cosmic-product">
      <div className="wra-product-starfield" aria-hidden="true" />
      <div className="product-stage">
        <ProductImage image={selectedVariant?.image} backImage={backImage} />
      </div>
      <div className="product-main">
        <p className="shelf-kicker">We Rise Above</p>
        <h1>{title}</h1>
        <p className="shelf-canon">No final form.</p>
        <ProductPrice
          price={selectedVariant?.price}
          compareAtPrice={selectedVariant?.compareAtPrice}
        />
        <br />
        <ProductForm
          productOptions={productOptions}
          selectedVariant={selectedVariant}
        />
        <br />
        <br />
        <p>
          <strong>Description</strong>
        </p>
        <br />
        <div
          className="product-description"
          dangerouslySetInnerHTML={{__html: descriptionHtml}}
        />
        <br />
      </div>
      <Analytics.ProductView
        data={{
          products: [
            {
              id: product.id,
              title: product.title,
              price: selectedVariant?.price.amount || '0',
              vendor: product.vendor,
              variantId: selectedVariant?.id || '',
              variantTitle: selectedVariant?.title || '',
              quantity: 1,
            },
          ],
        }}
      />
    </div>
    {/* You may also like — the product → product path. Cards carry
        the hover back-view and prefetch on intent, so the next
        product is one tap from here instead of a trip back out to
        the collection. Renders nothing when no recommendations
        come back. */}
    <Suspense fallback={null}>
      <Await resolve={recommendations}>
        {(items) =>
          items.length > 0 ? (
            <section className="product-recommendations">
              <p className="shelf-kicker">Keep moving</p>
              <h2>You may also like</h2>
              <div className="recommendations-grid">
                {items.slice(0, 4).map((item) => (
                  <ProductItem key={item.id} product={item} loading="lazy" />
                ))}
              </div>
            </section>
          ) : null
        }
      </Await>
    </Suspense>
    </>
  );
}

const PRODUCT_VARIANT_FRAGMENT = `#graphql
  fragment ProductVariant on ProductVariant {
    availableForSale
    compareAtPrice {
      amount
      currencyCode
    }
    id
    image {
      __typename
      id
      url
      altText
      width
      height
    }
    price {
      amount
      currencyCode
    }
    product {
      id
      title
      handle
    }
    selectedOptions {
      name
      value
    }
    sku
    title
    unitPrice {
      amount
      currencyCode
    }
  }
` as const;

const PRODUCT_FRAGMENT = `#graphql
  fragment Product on Product {
    id
    title
    vendor
    handle
    descriptionHtml
    description
    encodedVariantExistence
    encodedVariantAvailability
    options {
      name
      optionValues {
        name
        firstSelectableVariant {
          ...ProductVariant
        }
        swatch {
          color
          image {
            previewImage {
              url
            }
          }
        }
      }
    }
    selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
      ...ProductVariant
    }
    adjacentVariants (selectedOptions: $selectedOptions) {
      ...ProductVariant
    }
    seo {
      description
      title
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
  }
  ${PRODUCT_VARIANT_FRAGMENT}
` as const;

const PRODUCT_QUERY = `#graphql
  query Product(
    $country: CountryCode
    $handle: String!
    $language: LanguageCode
    $selectedOptions: [SelectedOptionInput!]!
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...Product
    }
  }
  ${PRODUCT_FRAGMENT}
` as const;

// The fragment mirrors the ProductItem fragment on the collection
// routes field-for-field (including media(first: 10), which is what
// gives the rail's cards their hover back-view), so the rail renders
// through the same ProductItem component as the collection grids.
const PRODUCT_RECOMMENDATIONS_QUERY = `#graphql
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
  query ProductRecommendations(
    $productId: ID!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    productRecommendations(productId: $productId, intent: RELATED) {
      ...ProductItem
    }
  }
` as const;


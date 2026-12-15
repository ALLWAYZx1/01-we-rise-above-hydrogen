import {useLoaderData, Link} from 'react-router';
import {canonicalLink} from '~/lib/seo';
import type {Route} from './+types/($locale).collections._index';
import {Image} from '~/lib/legacy-components';
import {getPaginationVariables} from '~/lib/pagination';
import {PaginatedResourceSection} from '~/components/PaginatedResourceSection';
import {legacyContext} from '~/lib/context';
import collectionFallbackArt from '~/assets/campaign-sunrise-art.webp';
import type {
  Collection,
  CollectionConnection,
} from '@shopify/hydrogen/storefront-api-types';

export const meta: Route.MetaFunction = () => [
  {title: 'Collections | We Rise Above'},
  {
    name: 'description',
    content: 'Browse the We Rise Above collection lineup.',
  },
  canonicalLink('/collections'),
];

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
async function loadCriticalData({context, request}: Route.LoaderArgs) {
  const paginationVariables = getPaginationVariables(request, {
    // ALLWAYZ 2026-11-29: every collection on one page — at 4 per page
    // most shelves looked missing from the index.
    pageBy: 24,
  });

  const [{collections}] = await Promise.all([
    legacyContext(context).storefront.query<{collections: CollectionConnection}>(COLLECTIONS_QUERY, {
      variables: paginationVariables,
    }),
    // Add other queries here, so that they are loaded in parallel
  ]);

  // Shopify's built-in "Home page" collection (handle `frontpage`)
  // is not a real shelf — keep its empty tile out of the index grid.
  // The collection itself is untouched and still resolves at its URL.
  return {
    collections: {
      ...collections,
      nodes: collections.nodes.filter(
        (collection) => collection.handle !== 'frontpage',
      ),
    },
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

export default function Collections() {
  const {collections} = useLoaderData<typeof loader>();

  return (
    <div className="collections">
      <header className="shelf-mast">
        <p className="shelf-kicker">We Rise Above</p>
        <h1>Collections</h1>
        <p className="shelf-canon">Pressure builds. We rise. No final form.</p>
      </header>
      <PaginatedResourceSection<Collection>
        connection={collections}
        resourcesClassName="collections-grid"
      >
        {({node: collection, index}) => (
          <CollectionItem
            key={collection.id}
            collection={collection}
            index={index}
          />
        )}
      </PaginatedResourceSection>
    </div>
  );
}

function CollectionItem({
  collection,
  index,
}: {
  collection: Collection;
  index: number;
}) {
  return (
    <Link
      className="collection-item"
      key={collection.id}
      to={`/collections/${collection.handle}`}
      prefetch="intent"
    >
      {collection?.image ? (
        <Image
          alt={collection.image.altText || collection.title}
          aspectRatio="1/1"
          data={collection.image}
          loading={index < 3 ? 'eager' : undefined}
          sizes="(min-width: 75em) 33vw, (min-width: 45em) 50vw, 100vw"
        />
      ) : (
        // ALLWAYZ 2026-12-09: the "Home page" collection (handle
        // `home-page`) carries no image in Shopify, so its card
        // rendered as an empty tile while every other shelf showed
        // art. Fall back to the brand sunrise art — the same asset
        // the homepage statement section uses — so the card reads
        // like the rest of the grid.
        <img
          alt={collection.title}
          src={collectionFallbackArt}
          loading={index < 3 ? 'eager' : 'lazy'}
          style={{aspectRatio: '1/1', objectFit: 'cover', width: '100%'}}
        />
      )}
      <h5>{collection.title}</h5>
    </Link>
  );
}

const COLLECTIONS_QUERY = `#graphql
  fragment Collection on Collection {
    id
    title
    handle
    image {
      id
      url
      altText
      width
      height
    }
  }
  query StoreCollections(
    $country: CountryCode
    $endCursor: String
    $first: Int
    $language: LanguageCode
    $last: Int
    $startCursor: String
  ) @inContext(country: $country, language: $language) {
    collections(
      first: $first,
      last: $last,
      before: $startCursor,
      after: $endCursor
    ) {
      nodes {
        ...Collection
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
    }
  }
` as const;

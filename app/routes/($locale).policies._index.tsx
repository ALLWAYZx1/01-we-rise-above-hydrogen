import {useLoaderData, Link} from 'react-router';
import {canonicalLink} from '~/lib/seo';
import type {Route} from './+types/($locale).policies._index';
import type {PoliciesQuery} from 'storefrontapi.generated';
import type {ShopPolicy} from '@shopify/hydrogen/storefront-api-types';
import {legacyContext} from '~/lib/context';

export const meta: Route.MetaFunction = () => [
  {title: 'Store Policies | We Rise Above'},
  {
    name: 'description',
    content: 'Read the store policies for We Rise Above.',
  },
  canonicalLink('/policies'),
];

export async function loader({context}: Route.LoaderArgs) {
  const data: PoliciesQuery = await legacyContext(context).storefront.query(POLICIES_QUERY);

  const shopPolicies = data.shop;
  const policies: ShopPolicy[] = [
    shopPolicies?.privacyPolicy,
    shopPolicies?.shippingPolicy,
    shopPolicies?.termsOfService,
    shopPolicies?.refundPolicy,
    shopPolicies?.subscriptionPolicy,
  ].filter((policy): policy is ShopPolicy => policy != null);

  if (!policies.length) {
    throw new Response('No policies found', {status: 404});
  }

  return {policies};
}

export default function Policies() {
  const {policies} = useLoaderData<typeof loader>();

  return (
    <div className="policies">
      <h1>Policies</h1>
      <div>
        {policies.map((policy) => (
          <fieldset key={policy.id}>
            <Link to={`/policies/${policy.handle}`}>{policy.title}</Link>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

const POLICIES_QUERY = `#graphql
  fragment PolicyItem on ShopPolicy {
    id
    title
    handle
  }
  query Policies ($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    shop {
      privacyPolicy {
        ...PolicyItem
      }
      shippingPolicy {
        ...PolicyItem
      }
      termsOfService {
        ...PolicyItem
      }
      refundPolicy {
        ...PolicyItem
      }
      subscriptionPolicy {
        id
        title
        handle
      }
    }
  }
` as const;

import {Link} from 'react-router';
import {Image, Money} from '~/lib/legacy-components';
import type {
  ProductItemFragment,
  CollectionItemFragment,
} from 'storefrontapi.generated';
import {useVariantUrl} from '~/lib/variants';

export function ProductItem({
  product,
  loading,
}: {
  product: (CollectionItemFragment | ProductItemFragment) & {
    // Selected by the card fragments ahead of the generated types;
    // codegen folds this into the fragment types on its next run.
    description?: string | null;
  };
  loading?: 'eager' | 'lazy';
}) {
  const variantUrl = useVariantUrl(product.handle);
  const mediaImages = (product.media?.nodes ?? []).flatMap((node) =>
    node.__typename === 'MediaImage' && node.image ? [node.image] : [],
  );
  const image = product.featuredImage ?? mediaImages[0];
  // Hover pair: the back view. Compare by URL, never by id — the same
  // file carries a ProductImage gid as featuredImage and an ImageSource
  // gid under media, so an id comparison can never exclude the featured
  // image and paired the front with itself (ALLWAYZ, 2026-11-26).
  // Prefer the first different-URL image named as a back view.
  const distinctImages = mediaImages.filter(
    (media) => media.url !== image?.url,
  );
  const backImage =
    distinctImages.find((media) =>
      /back/i.test(`${media.url} ${media.altText ?? ''}`),
    ) ?? distinctImages[0];
  return (
    <Link
      className="product-item"
      key={product.id}
      prefetch="intent"
      to={variantUrl}
    >
      {image && (
        <span className="product-item-media">
          <Image
            alt={image.altText || product.title}
            aspectRatio="4/5"
            className="product-item-image"
            data={image}
            loading={loading}
            sizes="(min-width: 45em) 33vw, 50vw"
          />
          {backImage && (
            <Image
              alt=""
              aspectRatio="4/5"
              className="product-item-image product-item-image-back"
              data={backImage}
              loading={loading}
              sizes="(min-width: 45em) 33vw, 50vw"
            />
          )}
        </span>
      )}
      <h4>{product.title}</h4>
      <small>
        <Money data={product.priceRange.minVariantPrice} />
      </small>
      {product.description ? (
        <p className="product-item-description">
          {product.description.length > 120
            ? `${product.description.slice(0, 117).trimEnd()}…`
            : product.description}
        </p>
      ) : null}
    </Link>
  );
}

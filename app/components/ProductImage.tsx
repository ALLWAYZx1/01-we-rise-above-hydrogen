import type {ProductVariant} from '@shopify/hydrogen/storefront-api-types';
import {useState} from 'react';
import {Image} from '~/lib/legacy-components';

export function ProductImage({
  image,
  backImage,
}: {
  image: ProductVariant['image'];
  backImage?: {
    id?: string | null;
    url: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  };
}) {
  const [showBack, setShowBack] = useState(false);

  if (!image) {
    return <div className="product-image" />;
  }

  const images = (
    <>
      <Image
        alt={image.altText || 'Product Image'}
        aspectRatio="1/1"
        data={image}
        key={image.id}
        loading="eager"
        sizes="(min-width: 45em) 50vw, 100vw"
      />
      {backImage && (
        <Image
          alt=""
          aspectRatio="1/1"
          className="product-image-back"
          data={backImage}
          key={backImage.id}
          loading="lazy"
          sizes="(min-width: 45em) 50vw, 100vw"
        />
      )}
    </>
  );

  if (!backImage) {
    return <div className="product-image">{images}</div>;
  }

  return (
    <button
      type="button"
      className={`product-image${showBack ? ' is-back' : ''}`}
      aria-label={showBack ? 'Show product front image' : 'Show product back image'}
      aria-pressed={showBack}
      onClick={() => setShowBack((current) => !current)}
    >
      {images}
    </button>
  );
}

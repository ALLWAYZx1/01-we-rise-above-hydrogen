import type {ProductVariant} from '@shopify/hydrogen/storefront-api-types';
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
  if (!image) {
    return <div className="product-image" />;
  }
  return (
    <div
      className="product-image"
      tabIndex={backImage ? 0 : undefined}
      aria-label={backImage ? 'Product image, hover or focus to see the back' : undefined}
    >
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
    </div>
  );
}

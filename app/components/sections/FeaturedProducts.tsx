/**
 * FeaturedProducts — ported from Forward's `featured-products` section.
 *
 * Translation notes:
 * - Forward resolved products through a Weaverse loader and, when none
 *   were picked, rendered placeholder cards built on `IMAGES_PLACEHOLDERS`
 *   from `@weaverse/hydrogen/next` — Weaverse-hosted CDN art. That is on
 *   the kill list twice over (editor dependency + placeholder CDN), so the
 *   port renders an honest empty state instead: heading, a plain
 *   "nothing here yet" line, no fake products, no borrowed images.
 *
 * RESKIN v1 (spec §4 + its fallback) launched the row as IMAGE-HOLD
 * FRAMES: DEEP BLACK 3:4
 * frames carrying a gold garment silhouette labeled AWAITING ART, with
 * the REAL product title (ivory small caps, below the frame) and the
 * REAL price (gold, tabular, right-aligned on the title's baseline)
 * from the live catalog data.
 *
 * ART LIVE (2026-11-20, ALLWAYZ ruling): the hold outlived its brief —
 * live screenshots showed AWAITING ART on products that DO carry real
 * featured art in Shopify (the same products render it on collection
 * pages), while every query feeding this section already requests
 * `featuredImage`. The frames now render each product's REAL featured
 * image whenever one exists; the AWAITING ART hold remains ONLY for a
 * product that genuinely has no image. The frames are holds, not
 * shoppable tiles: no add-to-cart, no fake imagery. On hover
 * the frame holds still while a champagne light sweep crosses it once
 * (400ms); the middle two frames lift 4px over a faint gold glow.
 * Layout: centered "RIZE PIECES" eyebrow, the row framed by gold
 * hairlines above and below, gallery spacing (32px+) — gallery first,
 * grid second.
 */
import {Link} from 'react-router';
import {Image, Money} from '~/lib/legacy-components';
import type {
  CollectionItemFragment,
  ProductItemFragment,
} from 'storefrontapi.generated';
import {GarmentSilhouette} from './GarmentSilhouette';
import type {SectionCta} from './section-types';

export type FeaturedProduct =
  | CollectionItemFragment
  | ProductItemFragment;

export interface FeaturedProductsProps {
  eyebrow?: string;
  heading: string;
  products: FeaturedProduct[];
  collectionCta?: SectionCta;
}

export function FeaturedProducts({
  eyebrow,
  heading,
  products,
  collectionCta,
}: FeaturedProductsProps) {
  return (
    <section
      data-section="featured-products"
      aria-labelledby="featured-products-title"
      className="bg-[var(--wra-void)] px-5 py-10 text-[var(--wra-ivory)] md:px-10 md:py-12"
    >
      <div className="mx-auto max-w-[1400px]">
        <header className="mb-6 text-center">
          {eyebrow ? (
            <p className="mb-3 text-xs font-semibold tracking-[0.3em] text-[var(--wra-gold)] uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h2
            id="featured-products-title"
            className="wra-display text-4xl font-bold tracking-tight uppercase md:text-5xl"
          >
            {heading}
          </h2>
        </header>
        {products.length > 0 ? (
          <div className="border-y border-[var(--wra-gold-line)] py-6 md:py-8">
            {/* ENERGY PASS — a horizontal snap rail on small screens,
                the four-across grid on desktop. Same real products;
                real art where it exists, hold frames only where not. */}
            <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:pb-0">
              {products.map((product, index) => (
                <article
                  key={product.id}
                  className={`wra-tile min-w-[70%] snap-start sm:min-w-[44%] md:min-w-0 ${
                    index === 1 || index === 2
                      ? 'transition-[transform,box-shadow] duration-700 ease-out md:hover:-translate-y-1 md:hover:shadow-[0_0_44px_rgba(212,175,55,0.14)]'
                      : ''
                  }`}
                  data-hold-frame={product.handle}
                >
                  <Link
                    className="block text-inherit no-underline"
                    prefetch="intent"
                    to={`/products/${product.handle}`}
                    aria-label={product.title}
                  >
                  <div className="wra-hold flex aspect-[3/4] items-center justify-center bg-[var(--wra-panel)]">
                    {product.featuredImage ? (
                      <Image
                        alt={product.featuredImage.altText || product.title}
                        aspectRatio="3/4"
                        className="h-full w-full object-cover"
                        data={product.featuredImage}
                        sizes="(min-width: 768px) 25vw, 70vw"
                      />
                    ) : (
                      <>
                        <GarmentSilhouette className="h-[62%] w-auto" />
                        <span className="absolute inset-x-0 bottom-4 text-center text-[11px] font-semibold tracking-[0.3em] text-[var(--wra-gold)] uppercase">
                          Awaiting art
                        </span>
                      </>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-4">
                    <h3 className="wra-tile-title m-0 text-lg leading-snug font-semibold tracking-[0.06em] uppercase">
                      {product.title}
                    </h3>
                    <p className="m-0 shrink-0 text-base text-[var(--wra-gold)] tabular-nums">
                      <Money data={product.priceRange.minVariantPrice} />
                    </p>
                  </div>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <p
            data-empty-state="featured-products"
            className="border border-dashed border-[var(--wra-gold-line)] px-6 py-12 text-center text-[var(--wra-ivory-70)]"
          >
            Nothing here yet — the next drop fills this grid.
          </p>
        )}
        {collectionCta ? (
          <div className="mt-6 text-center">
            <Link
              className="wra-cta inline-block text-sm font-semibold tracking-[0.3em] text-[var(--wra-gold)] uppercase"
              to={collectionCta.href}
            >
              {collectionCta.label}
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}

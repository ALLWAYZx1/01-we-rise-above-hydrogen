import snapshotJson from '~/data/catalog-snapshot.json';

// ─────────────────────────────────────────────────────────────────────────
// DIRECT Phase 1 — catalog snapshot loader.
//
// The storefront's DIRECT lane reads the catalog from a repo-baked
// snapshot (app/data/catalog-snapshot.json, generated from the Printful
// sync pull of store 18826181) instead of querying Shopify at runtime.
// This module is the only place that knows the snapshot's shape; the
// rest of the DIRECT lane consumes the typed helpers below.
//
// Prices in the snapshot are the Printful retail prices (USD strings,
// e.g. "68.00"); `priceCents` is the same value as integer cents and is
// the only representation money code should use.
// ─────────────────────────────────────────────────────────────────────────

export type CatalogVariant = {
  /** Shopify variant id (the snapshot's join key back to the live catalog). */
  id: string;
  /** Option tail of the Printful variant name, e.g. "Black / XS". */
  title: string;
  options: string[];
  sku: string;
  /** Retail price as a decimal string, e.g. "68.00". */
  price: string;
  priceCents: number;
  /** Printful fulfillment cost as a decimal string. Never shown to buyers. */
  printfulCost: string;
  printfulCostCents: number;
  synced: boolean;
};

export type CatalogProduct = {
  /** Printful sync product id. */
  id: string;
  shopifyProductId: string;
  title: string;
  handle: string;
  variants: CatalogVariant[];
};

export type CatalogSnapshot = {
  version: number;
  generatedAt: string;
  source: {
    provider: string;
    storeId: string;
    note: string;
  };
  currency: string;
  productCount: number;
  variantCount: number;
  products: CatalogProduct[];
};

export const catalogSnapshot = snapshotJson as unknown as CatalogSnapshot;

export function getCatalogProducts(): CatalogProduct[] {
  return catalogSnapshot.products;
}

export function getCatalogProductByHandle(
  handle: string,
): CatalogProduct | undefined {
  return catalogSnapshot.products.find((product) => product.handle === handle);
}

export type CatalogVariantMatch = {
  product: CatalogProduct;
  variant: CatalogVariant;
};

/** Resolve a variant id (Shopify variant id) to its product + variant. */
export function findVariantById(variantId: string): CatalogVariantMatch | undefined {
  for (const product of catalogSnapshot.products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return {product, variant};
  }
  return undefined;
}

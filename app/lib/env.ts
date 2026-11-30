import {createContext} from 'react-router';

export type Env = {
  MOCK_SHOP?: string;
  PRIVATE_STOREFRONT_API_TOKEN?: string;
  PUBLIC_CHECKOUT_DOMAIN?: string;
  PUBLIC_STORE_DOMAIN?: string;
  PUBLIC_STOREFRONT_API_TOKEN?: string;
  PUBLIC_STOREFRONT_ID?: string;
  PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID?: string;
  PUBLIC_GA_MEASUREMENT_ID?: string;
  PUBLIC_META_PIXEL_ID?: string;
  SESSION_SECRET?: string;
  SHOP_ID?: string;
  // DIRECT lane (Phase 1) — server-only secrets, set in Oxygen env.
  // The lane is inert until these are present AND the Stripe account's
  // activation form is complete. See docs/direct-phase1.md.
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  PRINTFUL_API_TOKEN?: string;
  PRINTFUL_STORE_ID?: string;
  PUBLIC_DIRECT_BASE_URL?: string;
};

export const envContext = createContext<Env>();

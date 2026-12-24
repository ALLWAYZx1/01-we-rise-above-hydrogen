# We Rise Above

We Rise Above is an independent streetwear storefront built with Shopify Hydrogen and React Router.

- Production storefront: https://weriseabove.life
- Shopify store domain: `weriseabovee.myshopify.com`
- Repository: canonical Hydrogen storefront for We Rise Above

## Runtime

- Shopify Hydrogen: `^2026.10.3`
- React / React DOM: `^19.3.1`
- React Router: `8.5.5`
- React Router DOM: `7.18.8`
- Vite: `^8.4.1`
- Node.js: `^22 || ^24`

## Local development

Requirements: Node.js 22 or 24.

```sh
npm ci
cp .env.example .env
npm run dev
```

## Validation

```sh
npm run build
npm run lint
npm run typecheck
```

## Store connection

The real Shopify Storefront client uses these environment bindings:

- `PRIVATE_STOREFRONT_API_TOKEN` — server-only private Storefront API token. Never expose it to browser code or commit its value.
- `PUBLIC_STORE_DOMAIN` — the Shopify `myshopify.com` domain.
- `PUBLIC_STOREFRONT_ID` — optional Storefront ID for Shopify analytics.
- `PUBLIC_CHECKOUT_DOMAIN` — checkout domain used by the Content Security Policy.
- `SESSION_SECRET` — signed session cookie secret.
- `SHOP_ID` and `PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID` — Customer Account API configuration.

`MOCK_SHOP=1` explicitly selects mock.shop for local/demo work. Oxygen production does not silently fall back to mock products when the real Storefront credentials are missing.

Optional public analytics overrides:

- `PUBLIC_GA_MEASUREMENT_ID`
- `PUBLIC_META_PIXEL_ID`

See `.env.example` for the variable names only. Populate local values from the correct We Rise Above Shopify environment. Never commit secrets.

## CI and production deployment

GitHub Actions runs dependency installation, Hydrogen build, lint, and typecheck. The Oxygen production workflow is manual-only, requires the `main` branch, and requires an explicit `confirm_production=yes` input. A merge or green CI run is not itself a production deployment.

Production deployment remains an owner-approved action.

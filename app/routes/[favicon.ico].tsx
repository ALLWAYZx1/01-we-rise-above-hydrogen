import type {Route} from './+types/[favicon.ico]';

/**
 * Browsers that do not read the <link rel="icon"> in app/root.tsx
 * default-request /favicon.ico. There is no .ico asset in public/ (the
 * canonical crown-emblem icon is public/favicon.svg, #246), so that
 * request 404s. Redirect it to the exact existing SVG art — no new or
 * altered artwork.
 */
export function loader({request}: Route.LoaderArgs) {
  return Response.redirect(new URL('/favicon.svg', request.url), 301);
}

// Shopify's primary domain is www: the apex 301-redirects to www
// (x-redirect-reason: primary_domain_redirection), and sitemap.xml /
// robots.txt already list www URLs. Canonical/og/JSON-LD must use www
// too — pointing them at the apex made every canonical a redirect back
// to www, which Google Search Console reports as "Redirect error"
// (2026-12-23). Keep this in sync with the Shopify primary domain.
export const WRA_SITE_URL = 'https://www.weriseabove.life';

/**
 * Canonical link descriptor for React Router `meta` exports.
 * A bare `{rel: 'canonical', href}` renders as an invalid
 * <meta rel="canonical"> that crawlers ignore — `tagName: 'link'`
 * is what makes it a real <link rel="canonical">. Always absolute,
 * always on the production domain, query string stripped by callers
 * passing a clean path.
 */
export function canonicalLink(path: string) {
  // Homepage canonical is the bare origin (no trailing slash); other
  // paths keep their segment, also without a trailing slash.
  const suffix =
    path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  const clean = path.startsWith('http')
    ? path.replace(/\/+$/, '')
    : `${WRA_SITE_URL}${suffix.replace(/\/+$/, '')}`;
  return {tagName: 'link', rel: 'canonical', href: clean} as const;
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export const ORGANIZATION_WEBSITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${WRA_SITE_URL}/#organization`,
      name: 'We Rise Above',
      url: WRA_SITE_URL,
      email: 'hello@weriseabove.life',
      // SEO Phase 2 (2026-12-03): entity links for AI/search discovery.
      // Only profiles verified as We Rise Above's own are listed; the
      // brand's Facebook/YouTube profile URLs are added once verified.
      sameAs: ['https://www.instagram.com/weriseabove.life_/'],
    },
    {
      '@type': 'WebSite',
      '@id': `${WRA_SITE_URL}/#website`,
      name: 'We Rise Above',
      url: WRA_SITE_URL,
      publisher: {'@id': `${WRA_SITE_URL}/#organization`},
    },
  ],
} as const;


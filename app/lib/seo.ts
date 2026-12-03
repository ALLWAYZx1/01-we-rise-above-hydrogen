export const WRA_SITE_URL = 'https://weriseabove.life';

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


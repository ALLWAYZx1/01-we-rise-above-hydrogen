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

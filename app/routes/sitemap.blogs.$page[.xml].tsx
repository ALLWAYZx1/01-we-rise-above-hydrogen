import {getSitemap} from '~/lib/sitemap';
import {legacyContext} from '~/lib/context';

// Explicit non-locale route: /sitemap/blogs/1.xml was swallowed by
// ($locale).blogs.$blogHandle (locale='sitemap') and 404'd, failing
// GSC validation Dec 20 2026. Static 'sitemap' segment wins routing.
export async function loader({request, params, context}: any) {
  const {storefront} = legacyContext(context);
  const response = await getSitemap({
    storefront,
    request,
    params: {type: 'blogs', page: params.page},
    locales: [],
    getLink: ({type, baseUrl, handle}: any) => `${baseUrl}/${type}/${handle}`,
  });
  response.headers.set('Cache-Control', `max-age=${60 * 60 * 24}`);
  return response;
}

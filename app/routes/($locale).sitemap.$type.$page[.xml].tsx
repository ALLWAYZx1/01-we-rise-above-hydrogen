import type {Route} from './+types/($locale).sitemap.$type.$page[.xml]';
import {getSitemap} from '~/lib/sitemap';
import {legacyContext} from '~/lib/context';

export async function loader({
  request,
  params,
  context,
}: Route.LoaderArgs) {
  const {storefront} = legacyContext(context);
  const response = await getSitemap({
    storefront,
    request,
    params,
    locales: [], // domestic US only: locale alternates canonicalize to apex = duplicate signals (GSC Dec 20)
    getLink: ({type, baseUrl, handle, locale}) => {
      if (!locale) return `${baseUrl}/${type}/${handle}`;
      return `${baseUrl}/${locale}/${type}/${handle}`;
    },
  });

  response.headers.set('Cache-Control', `max-age=${60 * 60 * 24}`);

  return response;
}

import { fontStylesheet } from '@marea/blocks/fonts';
import { FONTS } from '@marea/schema';
import type { Route } from './+types/fonts';

const MAX_FAMILIES = 2;

export function loader({ request }: Route.LoaderArgs) {
  const families = new URL(request.url).searchParams.getAll('family');
  const known = families.every((family) => FONTS.includes(family));
  if (!known || families.length < 1 || families.length > MAX_FAMILIES) {
    return new Response(null, { status: 404 });
  }
  return new Response(fontStylesheet(families), {
    headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
}

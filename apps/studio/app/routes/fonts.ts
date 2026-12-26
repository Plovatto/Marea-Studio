import { fontStylesheet } from '@marea/blocks/fonts';
import { FONTS } from '@marea/schema';
import { guarded } from '../auth/guard.server.ts';

const stylesheet = fontStylesheet(FONTS);

export const loader = guarded(
  'public',
  () =>
    new Response(stylesheet, {
      headers: {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
    }),
);

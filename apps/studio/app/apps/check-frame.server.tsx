import {
  checkSiteIdSchema,
  publishedKey,
  readCheckFrameQuery,
  type CheckTheme,
  type Language,
} from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { siteOfOrigin, type VisitorEnv } from './public-visitor.server.ts';

export const FRAME_ANCESTOR_HEADER = 'x-marea-frame-ancestor';

const CAPTCHA_LANGUAGES: Partial<Record<Language, string>> = {
  'pt-BR': 'pt-br',
  'zh-Hans': 'zh-cn',
};

const NO_STORE = { 'cache-control': 'no-store' };

interface CheckFrameDeps {
  env: Pick<VisitorEnv, 'SITE_HOSTS' | 'DB'> & {
    BUCKET: Pick<R2Bucket, 'head'>;
    TURNSTILE_SITE_KEY: string;
  };
  allowLocalhost: boolean;
}

interface CheckFrameAssets {
  script: string;
  style: string;
}

interface FrameSettings {
  siteKey: string;
  siteId: string;
  origin: string;
  theme: CheckTheme;
  language: Language;
  captchaLanguage: string;
}

const notFound = () => new Response(null, { status: 404, headers: NO_STORE });

function FrameDocument({
  settings,
  assets,
}: Readonly<{ settings: FrameSettings; assets: CheckFrameAssets }>) {
  return (
    <html lang={settings.language}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <title>Marea Studio</title>
        <link rel="stylesheet" href={assets.style} />
        <script type="module" src={assets.script} />
      </head>
      <body>
        <main
          id="check"
          data-site-key={settings.siteKey}
          data-site-id={settings.siteId}
          data-origin={settings.origin}
          data-theme={settings.theme}
          data-language={settings.captchaLanguage}
        />
      </body>
    </html>
  );
}

export async function checkFrame(
  request: Request,
  siteId: string,
  deps: CheckFrameDeps,
  assets: CheckFrameAssets,
): Promise<Response> {
  const query = readCheckFrameQuery(new URL(request.url).searchParams);
  if (!checkSiteIdSchema.safeParse(siteId).success || !query) return notFound();
  const visitor = await siteOfOrigin(query.origin, deps);
  if (visitor?.siteId !== siteId) return notFound();
  if (!(await deps.env.BUCKET.head(publishedKey(siteId)))) return notFound();
  const { theme, lang } = query;
  const settings = {
    siteKey: deps.env.TURNSTILE_SITE_KEY,
    siteId,
    origin: visitor.origin,
    theme,
    language: lang,
    captchaLanguage: CAPTCHA_LANGUAGES[lang] ?? lang,
  };
  const html = `<!doctype html>${renderToStaticMarkup(<FrameDocument settings={settings} assets={assets} />)}`;
  return new Response(html, {
    headers: {
      ...NO_STORE,
      'content-type': 'text/html; charset=utf-8',
      [FRAME_ANCESTOR_HEADER]: visitor.origin,
    },
  });
}

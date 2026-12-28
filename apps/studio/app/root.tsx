import { faviconUrl, figtreeUrl, themeUrl } from '@marea/ui/assets';
import type { ReactNode } from 'react';
import { Links, Meta, Scripts, ScrollRestoration, type LoaderFunctionArgs } from 'react-router';
import { getAuth } from './auth/auth.server.ts';
import { guarded } from './auth/guard.server.ts';
import { useLocale } from './components/use-locale.ts';
import { useUiThemeChoice } from './components/use-ui-theme.ts';
import { loadMessages } from './i18n/load-messages.ts';
import { resolveLocale } from './i18n/locale.server.ts';
import { keepOnSamePage } from './lib/same-page.ts';
import { chosenUiTheme } from './lib/ui-theme.ts';
import type { Route } from './+types/root.ts';

export const loader = guarded('public', async ({ request }: LoaderFunctionArgs) => {
  const session = await getAuth().api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });
  return {
    locale: await resolveLocale(request, session ? { id: session.user.id } : undefined),
    theme: chosenUiTheme(request.headers.get('cookie')),
  };
});

export async function clientLoader({ serverLoader }: Route.ClientLoaderArgs) {
  const data = await serverLoader();
  await loadMessages([data.locale]);
  return data;
}

export const shouldRevalidate = keepOnSamePage;

export function Layout({ children }: Readonly<{ children: ReactNode }>) {
  const locale = useLocale();
  const theme = useUiThemeChoice();

  return (
    <html lang={locale} data-theme={theme ?? undefined}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <link rel="preload" href={figtreeUrl} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="icon" href={faviconUrl} type="image/svg+xml" />
        <link rel="stylesheet" href={themeUrl} />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export { Outlet as default } from 'react-router';

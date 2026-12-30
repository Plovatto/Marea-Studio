import { faviconUrl, figtreeUrl, themeUrl } from '@marea/ui/assets';
import { useEffect, type ReactNode } from 'react';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  type LoaderFunctionArgs,
} from 'react-router';
import { getAuth } from './auth/auth.server.ts';
import { guarded } from './auth/guard.server.ts';
import { useLocale } from './components/use-locale.ts';
import { useUiThemeChoice } from './components/use-ui-theme.ts';
import { isMessagesLoaded } from './i18n/load-messages.ts';
import { resolveLocale } from './i18n/locale.server.ts';
import { reloadOnce } from './i18n/reload-once.ts';
import { keepOnSamePage } from './lib/same-page.ts';
import { chosenUiTheme } from './lib/ui-theme.ts';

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

export default function App() {
  const locale = useLocale();

  useEffect(() => {
    if (!isMessagesLoaded(locale)) reloadOnce();
  }, [locale]);

  return <Outlet />;
}

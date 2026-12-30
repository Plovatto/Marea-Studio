import { localesFromHeader } from '@marea/i18n';
import { isLanguage, languageOfCookie, type Language, type SwitcherView } from '@marea/schema';

export interface PageLanguages {
  main: Language;
  position: SwitcherView['position'];
  public: readonly Language[];
}

const BOT =
  /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|skype|embedly|quora|pinterest|lighthouse|curl|wget|python-requests|go-http-client/iu;

const isCrawler = (userAgent: string | null) => !userAgent || BOT.test(userAgent);

export function languagesOf(
  metadata: Record<string, string> | undefined,
): PageLanguages | undefined {
  const { main, public: listed, switcher } = metadata ?? {};
  if (!isLanguage(main)) return undefined;
  const found = (listed ?? '').split(',').filter(isLanguage);
  const languages = [...new Set(found)].filter((language) => language !== main);
  const position = switcher === 'footer' ? 'footer' : 'top';
  return languages.length > 0 ? { main, position, public: languages } : undefined;
}

export function preferredLanguage(request: Request, languages: PageLanguages) {
  if (isCrawler(request.headers.get('user-agent'))) return languages.main;
  const available: readonly Language[] = [languages.main, ...languages.public];
  const chosen = languageOfCookie(request.headers.get('cookie'));
  if (chosen && available.includes(chosen)) return chosen;
  return (
    localesFromHeader(request.headers.get('accept-language')).find((locale) =>
      available.includes(locale),
    ) ?? languages.main
  );
}

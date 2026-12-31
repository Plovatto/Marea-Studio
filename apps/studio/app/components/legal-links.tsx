import { createTranslator, legalLinks } from '@marea/i18n';
import { useLocale } from './use-locale.ts';

const tLegalLinks = createTranslator(legalLinks);

export const LEGAL_LINK_CLASS = 'inline-flex min-h-11 items-center underline';

export function LegalLinks() {
  const locale = useLocale();
  return (
    <nav className="flex flex-wrap gap-x-4 text-sm">
      <a href="/termos" className={LEGAL_LINK_CLASS}>
        {tLegalLinks(locale, 'termsLink')}
      </a>
      <a href="/privacidade" className={LEGAL_LINK_CLASS}>
        {tLegalLinks(locale, 'privacyLink')}
      </a>
    </nav>
  );
}

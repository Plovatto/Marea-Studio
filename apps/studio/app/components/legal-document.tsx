import { createTranslator, legal } from '@marea/i18n';
import { MareaLogo } from '@marea/ui';
import { Link } from 'react-router';
import { useLocale } from './use-locale.ts';

export const tLegal = createTranslator(legal);

export type LegalKey = Parameters<typeof tLegal>[1];

export type LegalSections = readonly (readonly [title: LegalKey, body: LegalKey])[];

const LINK_CLASS = 'inline-flex min-h-11 items-center underline';

export function LegalLinks() {
  const locale = useLocale();
  return (
    <nav className="flex flex-wrap gap-x-4 text-sm">
      <a href="/termos" className={LINK_CLASS}>
        {tLegal(locale, 'termsLink')}
      </a>
      <a href="/privacidade" className={LINK_CLASS}>
        {tLegal(locale, 'privacyLink')}
      </a>
    </nav>
  );
}

export function LegalDocument({
  title,
  sections,
}: Readonly<{ title: LegalKey; sections: LegalSections }>) {
  const locale = useLocale();
  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-4 py-16">
      <MareaLogo />
      <h1 className="font-display text-3xl font-[560]">{tLegal(locale, title)}</h1>
      {[...sections, ['contactTitle', 'contactBody'] as const].map(([heading, body]) => (
        <section key={heading} className="grid gap-2">
          <h2 className="text-lg font-bold">{tLegal(locale, heading)}</h2>
          <p className="leading-relaxed wrap-anywhere">{tLegal(locale, body)}</p>
        </section>
      ))}
      <LegalLinks />
      <Link to="/" className={LINK_CLASS}>
        {tLegal(locale, 'back')}
      </Link>
    </main>
  );
}

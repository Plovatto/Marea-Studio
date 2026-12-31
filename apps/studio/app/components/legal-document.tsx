import { createTranslator, legal } from '@marea/i18n';
import { MareaLogo } from '@marea/ui';
import { Link } from 'react-router';
import { LEGAL_LINK_CLASS, LegalLinks } from './legal-links.tsx';
import { pageTitle } from '../lib/page-title.ts';
import { useLocale } from './use-locale.ts';

const tLegal = createTranslator(legal);

export type LegalKey = Parameters<typeof tLegal>[1];

export const legalMeta =
  (title: LegalKey) =>
  ({ matches }: { matches: Parameters<typeof pageTitle>[0] }) =>
    pageTitle(matches, (locale) => tLegal(locale, title));

export type LegalSections = readonly (readonly [title: LegalKey, body: LegalKey])[];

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
      <Link to="/" className={LEGAL_LINK_CLASS}>
        {tLegal(locale, 'back')}
      </Link>
    </main>
  );
}

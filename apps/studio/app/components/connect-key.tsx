import { createTranslator, studio, type Locale } from '@marea/i18n';

const t = createTranslator(studio);

export function ConnectKeyLink({ locale }: Readonly<{ locale: Locale }>) {
  return (
    <a href="/ia/chave" className="underline">
      {t(locale, 'aiKeyQuotaEnded')}
    </a>
  );
}

export function KeyOffer({ locale, error }: Readonly<{ locale: Locale; error: string | null }>) {
  if (error !== 'ai.quota_reached' && error !== 'ai.exhausted') return null;
  return (
    <p>
      <ConnectKeyLink locale={locale} />
    </p>
  );
}

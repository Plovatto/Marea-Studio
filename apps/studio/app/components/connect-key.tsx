import { createTranslator, studio, type Locale } from '@marea/i18n';

const t = createTranslator(studio);

export function ConnectKeyLink({ locale }: Readonly<{ locale: Locale }>) {
  return (
    <a href="/ia/chave" className="underline">
      {t(locale, 'aiKeyQuotaEnded')}
    </a>
  );
}

export const isSpent = ({ used, quota }: Readonly<{ used: number; quota: number }>) =>
  used >= quota;

export function KeyOffer({
  locale,
  error,
  usage,
}: Readonly<{ locale: Locale; error: string | null; usage: { used: number; quota: number } }>) {
  if (isSpent(usage) || (error !== 'ai.quota_reached' && error !== 'ai.exhausted')) return null;
  return (
    <p>
      <ConnectKeyLink locale={locale} />
    </p>
  );
}

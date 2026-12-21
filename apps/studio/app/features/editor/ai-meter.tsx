import { createTranslator, studio, type Locale } from '@marea/i18n';
import { ConnectKeyLink } from '../../components/connect-key.tsx';

const t = createTranslator(studio);

export interface AiUsage {
  used: number;
  quota: number;
}

export function AiMeter({
  locale,
  usage,
  keyConnected,
}: Readonly<{ locale: Locale; usage: AiUsage; keyConnected: boolean }>) {
  const exhausted = usage.used >= usage.quota && !keyConnected;
  return (
    <p className="whitespace-nowrap text-sm text-muted">
      {t(locale, 'aiMeter', { used: usage.used, quota: usage.quota })}
      {exhausted ? (
        <>
          {' '}
          <ConnectKeyLink locale={locale} />
        </>
      ) : null}
    </p>
  );
}

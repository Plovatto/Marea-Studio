import { createTranslator, studio, type Locale } from '@marea/i18n';
import { ConnectKeyLink, isSpent } from '../../components/connect-key.tsx';

const t = createTranslator(studio);

export interface AiUsage {
  used: number;
  quota: number;
}

export function AiMeter({
  locale,
  usage,
  keyConnected,
  wrap = false,
}: Readonly<{ locale: Locale; usage: AiUsage; keyConnected: boolean; wrap?: boolean }>) {
  const exhausted = isSpent(usage) && !keyConnected;
  return (
    <p className={`text-sm text-muted ${wrap ? 'wrap-anywhere' : 'whitespace-nowrap'}`}>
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

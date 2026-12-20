import { createTranslator, studio, type Locale } from '@marea/i18n';

const t = createTranslator(studio);

export interface AiUsage {
  used: number;
  quota: number;
}

export function AiMeter({ locale, usage }: Readonly<{ locale: Locale; usage: AiUsage }>) {
  return (
    <p className="whitespace-nowrap text-sm text-muted">
      {t(locale, 'aiMeter', { used: usage.used, quota: usage.quota })}
    </p>
  );
}

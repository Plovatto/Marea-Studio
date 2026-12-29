import { createTranslator, phone, studio, type Locale } from '@marea/i18n';
import { AiMeter, type AiUsage } from '../../../components/ai-meter.tsx';
import type { UiTheme } from '../../../lib/ui-theme.ts';
import { ThemeToggle } from '../shared/index.ts';

const t = createTranslator(studio);
const tPhone = createTranslator(phone);

interface PhoneMenuProps {
  locale: Locale;
  usage: AiUsage;
  keyConnected: boolean;
  theme: UiTheme;
  onToggle: () => void;
  onHelp: () => void;
}

export function PhoneMenu({
  locale,
  usage,
  keyConnected,
  theme,
  onToggle,
  onHelp,
}: Readonly<PhoneMenuProps>) {
  return (
    <div className="grid gap-4">
      <a href="/" className="flex min-h-11 items-center underline">
        {t(locale, 'backToSites')}
      </a>
      <button
        type="button"
        onClick={onHelp}
        className="flex min-h-11 items-center justify-self-start underline"
      >
        {tPhone(locale, 'help')}
      </button>
      <AiMeter locale={locale} usage={usage} keyConnected={keyConnected} wrap />
      <div>
        <ThemeToggle locale={locale} theme={theme} onToggle={onToggle} />
      </div>
    </div>
  );
}

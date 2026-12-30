import type { Locale } from '@marea/i18n';
import { Button } from '@marea/ui';

type HintTexts = (locale: Locale, key: 'hint' | 'hintOpen') => string;

export interface AppHintView {
  texts: HintTexts;
  onOpen: () => void;
}

interface AppHintProps extends AppHintView {
  locale: Locale;
}

export function AppHint({ locale, texts, onOpen }: Readonly<AppHintProps>) {
  return (
    <div className="grid gap-2 rounded-lg border-2 border-ink p-3 text-sm">
      <p role="status">{texts(locale, 'hint')}</p>
      <Button variant="secondary" onClick={onOpen}>
        {texts(locale, 'hintOpen')}
      </Button>
    </div>
  );
}

import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';

const t = createTranslator(studio);

export function ReloadAlert({ locale, text }: Readonly<{ locale: Locale; text: string }>) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-lg border-2 border-ink p-3">
      <p className="flex-1 text-sm">{text}</p>
      <Button
        size="sm"
        onClick={() => {
          window.location.reload();
        }}
      >
        {t(locale, 'reload')}
      </Button>
    </div>
  );
}

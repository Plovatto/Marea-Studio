import { createTranslator, location as locationCatalog, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';

const t = createTranslator(locationCatalog);

interface LocationHintProps {
  locale: Locale;
  onOpen: () => void;
}

export function LocationHint({ locale, onOpen }: Readonly<LocationHintProps>) {
  return (
    <div role="status" className="grid gap-2 rounded-lg border-2 border-ink p-3 text-sm">
      <p>{t(locale, 'hint')}</p>
      <Button variant="secondary" onClick={onOpen}>
        {t(locale, 'hintOpen')}
      </Button>
    </div>
  );
}

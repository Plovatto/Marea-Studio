import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';

const t = createTranslator(studio);

export function MoveButtons({
  locale,
  index,
  total,
  onMove,
}: Readonly<{ locale: Locale; index: number; total: number; onMove: (to: number) => void }>) {
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        disabled={index === 0}
        onClick={() => {
          onMove(index - 1);
        }}
      >
        {t(locale, 'moveUp')}
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={index === total - 1}
        onClick={() => {
          onMove(index + 1);
        }}
      >
        {t(locale, 'moveDown')}
      </Button>
    </>
  );
}

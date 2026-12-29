import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';
import { useAsk } from '../assistant/index.ts';

const t = createTranslator(studio);

export interface UnpublishButtonProps {
  locale: Locale;
  busy: boolean;
  onConfirm: () => Promise<void>;
}

export function UnpublishButton({ locale, busy, onConfirm }: Readonly<UnpublishButtonProps>) {
  const { asking, ask, close, opener, group } = useAsk();

  const confirm = async () => {
    await onConfirm();
    close();
  };

  if (!asking) {
    return (
      <Button ref={opener} size="sm" variant="secondary" disabled={busy} onClick={ask}>
        {t(locale, 'unpublish')}
      </Button>
    );
  }

  return (
    <div
      ref={group}
      role="group"
      aria-label={t(locale, 'unpublish')}
      className="flex flex-wrap items-center gap-2"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || busy) return;
        event.preventDefault();
        close();
      }}
    >
      <p>{t(locale, 'unpublishAsk')}</p>
      <Button size="sm" variant="secondary" disabled={busy} onClick={close}>
        {t(locale, 'unpublishCancel')}
      </Button>
      <Button size="sm" disabled={busy} onClick={() => void confirm()}>
        {t(locale, busy ? 'unpublishing' : 'unpublishConfirm')}
      </Button>
    </div>
  );
}

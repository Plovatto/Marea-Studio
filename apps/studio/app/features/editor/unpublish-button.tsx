import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';
import { useEffect, useRef, useState } from 'react';

const t = createTranslator(studio);

export interface UnpublishButtonProps {
  locale: Locale;
  busy: boolean;
  onConfirm: () => Promise<void>;
}

export function UnpublishButton({ locale, busy, onConfirm }: Readonly<UnpublishButtonProps>) {
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (asking) cancel.current?.focus();
  }, [asking]);

  const close = () => {
    setAsking(false);
    queueMicrotask(() => opener.current?.focus());
  };

  const confirm = async () => {
    await onConfirm();
    close();
  };

  if (!asking) {
    return (
      <Button
        ref={opener}
        size="sm"
        variant="secondary"
        disabled={busy}
        onClick={() => {
          setAsking(true);
        }}
      >
        {t(locale, 'unpublish')}
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t(locale, 'unpublish')}
      className="flex items-center gap-2"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !busy) close();
      }}
    >
      <p>{t(locale, 'unpublishAsk')}</p>
      <Button size="sm" variant="secondary" disabled={busy} ref={cancel} onClick={close}>
        {t(locale, 'unpublishCancel')}
      </Button>
      <Button size="sm" disabled={busy} onClick={() => void confirm()}>
        {t(locale, busy ? 'unpublishing' : 'unpublishConfirm')}
      </Button>
    </div>
  );
}

import { createTranslator, studio, type Locale } from '@marea/i18n';
import { Button, Field } from '@marea/ui';
import { useState } from 'react';
import { useAsk } from './use-ask.ts';

const t = createTranslator(studio);

export interface DeleteSiteButtonProps {
  locale: Locale;
  name: string;
  address: string;
  busy: boolean;
  onConfirm: (confirmation: string) => Promise<void>;
}

const normalized = (text: string) => text.trim().toLowerCase();

export function DeleteSiteButton(props: Readonly<DeleteSiteButtonProps>) {
  const { locale, name, address, busy, onConfirm } = props;
  const { asking, ask, close, opener, group } = useAsk();
  const [typed, setTyped] = useState('');
  const accepted = [name, address, address.split('.')[0] ?? ''].map(normalized);
  const matches = typed.trim() !== '' && accepted.includes(normalized(typed));

  const cancel = () => {
    setTyped('');
    close();
  };

  if (!asking) {
    return (
      <Button ref={opener} size="sm" variant="secondary" disabled={busy} onClick={ask}>
        {t(locale, 'deleteSite')}
      </Button>
    );
  }

  return (
    <div
      ref={group}
      role="group"
      aria-label={t(locale, 'deleteSite')}
      className="flex flex-wrap items-end gap-2"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || busy) return;
        event.preventDefault();
        cancel();
      }}
    >
      <p>{t(locale, 'deleteAsk')}</p>
      <Field
        label={t(locale, 'deleteConfirmLabel')}
        value={typed}
        disabled={busy}
        autoComplete="off"
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
      <Button size="sm" variant="secondary" disabled={busy} onClick={cancel}>
        {t(locale, 'deleteCancel')}
      </Button>
      <Button size="sm" disabled={busy || !matches} onClick={() => void onConfirm(typed)}>
        {t(locale, busy ? 'deleting' : 'deleteConfirm')}
      </Button>
    </div>
  );
}

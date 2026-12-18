import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { LIMITS, siteNameSchema } from '@marea/schema';
import { Button, Field } from '@marea/ui';
import { useEffect, useRef, useState, type SyntheticEvent, type KeyboardEvent } from 'react';
import type { Rename } from './rename.ts';

const t = createTranslator(studio);

export interface RenameSiteProps {
  locale: Locale;
  name: string;
  rename: Rename;
}

export function RenameSite({ locale, name, rename }: Readonly<RenameSiteProps>) {
  const [saved, setSaved] = useState(name);
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [notice, setNotice] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  const editing = draft !== undefined;

  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      opener.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  const close = () => {
    restoreFocus.current = true;
    setDraft(undefined);
    setProblem(undefined);
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const parsed = siteNameSchema.safeParse(draft);
    if (!parsed.success) {
      setProblem(translateError(locale, 'name.invalid'));
      return;
    }
    if (parsed.data === saved) {
      close();
      return;
    }
    setBusy(true);
    const result = await rename(parsed.data);
    setBusy(false);
    if (result.type === 'renamed') {
      setSaved(result.name);
      setNotice(t(locale, 'siteRenamed'));
      close();
    } else {
      setProblem(
        result.type === 'refused'
          ? translateError(locale, result.error)
          : t(locale, 'signedOutNotice'),
      );
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };

  return (
    <div className="grid gap-2">
      {editing ? (
        <form onSubmit={(event) => void submit(event)} onKeyDown={onKeyDown} className="grid gap-2">
          <Field
            label={t(locale, 'siteName')}
            value={draft}
            maxLength={LIMITS.siteName}
            error={problem}
            autoFocus
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              {t(locale, 'saveName')}
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={close}>
              {t(locale, 'cancelRename')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <strong className="break-words">{saved}</strong>
          <Button
            ref={opener}
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setNotice('');
              setDraft(saved);
            }}
          >
            {t(locale, 'renameSite')}
          </Button>
        </div>
      )}
      <p aria-live="polite" className="text-sm">
        {notice}
      </p>
    </div>
  );
}

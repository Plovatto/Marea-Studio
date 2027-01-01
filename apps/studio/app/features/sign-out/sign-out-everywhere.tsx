import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';
import { useState, type SyntheticEvent } from 'react';
import type { SignOut } from './send-sign-out.ts';

const t = createTranslator(studio);

export interface SignOutEverywhereFormProps {
  locale: Locale;
  action: string;
  signOut: SignOut;
  onDone: () => void;
}

export function SignOutEverywhereForm({
  locale,
  action,
  signOut,
  onDone,
}: Readonly<SignOutEverywhereFormProps>) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    const result = await signOut();
    if (result.type === 'done') {
      onDone();
      return;
    }
    setError(
      result.type === 'refused'
        ? translateError(locale, result.error, result.params)
        : t(locale, 'signedOutNotice'),
    );
    setBusy(false);
  };

  return (
    <form
      method="post"
      action={action}
      onSubmit={(event) => void submit(event)}
      className="grid gap-2"
    >
      <Button type="submit" variant="secondary" disabled={busy}>
        {t(locale, 'signOutEverywhere')}
      </Button>
      {error ? (
        <p role="alert" className="font-semibold text-er wrap-anywhere">
          {error}
        </p>
      ) : null}
    </form>
  );
}

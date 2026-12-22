import { translateError, type ErrorCode, type Locale } from '@marea/i18n';
import { Button, Field } from '@marea/ui';
import type { ReactNode } from 'react';
import { Form } from 'react-router';

type KeyText = 'Label' | 'ReplaceLabel' | 'Connect' | 'Replace' | 'Remove';

interface KeyFormProps {
  locale: Locale;
  status: string | null;
  error: ErrorCode | undefined;
  connected: boolean;
  text: (suffix: KeyText) => string;
  maxLength: number;
  children?: ReactNode;
}

export function KeySteps({ items }: Readonly<{ items: string[] }>) {
  return (
    <ol className="grid list-decimal gap-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ol>
  );
}

export function KeyForm({
  locale,
  status,
  error,
  connected,
  text,
  maxLength,
  children,
}: Readonly<KeyFormProps>) {
  return (
    <>
      {status ? (
        <p role="status" className="font-semibold">
          {status}
        </p>
      ) : null}
      {error ? (
        <p role="alert" data-error={error} className="font-semibold">
          {translateError(locale, error)}
        </p>
      ) : null}
      <Form method="post" reloadDocument className="grid gap-3">
        {children}
        <Field
          label={text(connected ? 'ReplaceLabel' : 'Label')}
          name="apiKey"
          type="password"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={maxLength}
          required
        />
        <Button type="submit">{text(connected ? 'Replace' : 'Connect')}</Button>
      </Form>
      {connected ? (
        <Form method="post" reloadDocument className="grid">
          <input type="hidden" name="intent" value="remove" />
          <Button type="submit" variant="secondary">
            {text('Remove')}
          </Button>
        </Form>
      ) : null}
    </>
  );
}

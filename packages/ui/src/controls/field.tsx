import type { ComponentProps } from 'react';
import { inputStyle, Labeled } from './labeled.tsx';

type FieldProps = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
};

export function Field({
  label,
  error,
  hint,
  'aria-describedby': describedBy,
  ...input
}: Readonly<FieldProps>) {
  return (
    <Labeled label={label} error={error} hint={hint}>
      {(control) => (
        <input
          {...input}
          {...control}
          aria-describedby={
            [describedBy, control['aria-describedby']].filter(Boolean).join(' ') || undefined
          }
          className={inputStyle}
        />
      )}
    </Labeled>
  );
}

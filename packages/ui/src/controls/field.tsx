import type { ComponentProps } from 'react';
import { inputStyle, Labeled } from './labeled.tsx';

type FieldProps = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  label: string;
  error?: string | undefined;
};

export function Field({ label, error, ...input }: Readonly<FieldProps>) {
  return (
    <Labeled label={label} error={error}>
      {(control) => <input {...input} {...control} className={inputStyle} />}
    </Labeled>
  );
}

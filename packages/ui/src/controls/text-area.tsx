import type { ComponentProps } from 'react';
import { inputStyle, Labeled } from './labeled.tsx';

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'id' | 'className'> & {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
};

export function TextArea({ label, error, hint, ...input }: Readonly<TextAreaProps>) {
  return (
    <Labeled label={label} error={error} hint={hint}>
      {(control) => <textarea rows={3} {...input} {...control} className={inputStyle} />}
    </Labeled>
  );
}

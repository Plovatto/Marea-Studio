import type { ComponentProps } from 'react';
import { inputStyle, Labeled } from './labeled.tsx';

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'id' | 'className'> & {
  label: string;
  error?: string | undefined;
};

export function TextArea({ label, error, ...input }: Readonly<TextAreaProps>) {
  return (
    <Labeled label={label} error={error}>
      {(control) => <textarea rows={3} {...input} {...control} className={inputStyle} />}
    </Labeled>
  );
}

import { useId, type ReactNode } from 'react';

interface ControlProps {
  id: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface LabeledProps {
  label: string;
  error?: string | undefined;
  children: (control: ControlProps) => ReactNode;
}

export const boxStyle =
  'rounded-lg border border-line bg-surface text-ink aria-invalid:border-2 aria-invalid:border-ink';

export const inputStyle = `${boxStyle} w-full px-3 py-2`;

export function Labeled({ label, error, children }: Readonly<LabeledProps>) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
      })}
      {error ? (
        <p id={errorId} className="text-sm font-semibold">
          {error}
        </p>
      ) : null}
    </div>
  );
}

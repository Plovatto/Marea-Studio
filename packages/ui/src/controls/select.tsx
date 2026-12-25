import type { ChangeEvent } from 'react';
import { inputStyle, Labeled } from './labeled.tsx';

type SelectProps<Value extends string> = {
  label: string;
  describedBy?: string | undefined;
  error?: string | undefined;
  options: readonly {
    readonly value: Value;
    readonly label: string;
    readonly lang?: string;
  }[];
} & (
  | { value: NoInfer<Value>; onChange: (value: Value) => void }
  | { name: string; defaultValue: NoInfer<Value> }
);

export function Select<Value extends string>(props: Readonly<SelectProps<Value>>) {
  const { label, options } = props;
  const state =
    'name' in props
      ? { name: props.name, defaultValue: props.defaultValue }
      : {
          value: props.value,
          onChange: (event: ChangeEvent<HTMLSelectElement>) => {
            const chosen = options.find((option) => option.value === event.target.value);
            if (chosen) props.onChange(chosen.value);
          },
        };

  return (
    <Labeled label={label} error={props.error}>
      {(control) => (
        <select
          {...control}
          {...state}
          aria-describedby={
            [control['aria-describedby'], props.describedBy].filter(Boolean).join(' ') || undefined
          }
          className={inputStyle}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value} lang={option.lang}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Labeled>
  );
}

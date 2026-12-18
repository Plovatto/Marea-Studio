import { useId } from 'react';
import { RadioInput } from './radio-input.tsx';

interface SegmentedProps<Value extends string> {
  label: string;
  value: NoInfer<Value>;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
}

export function Segmented<Value extends string>({
  label,
  value,
  options,
  onChange,
}: Readonly<SegmentedProps<Value>>) {
  const name = useId();
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="cursor-pointer rounded-lg border border-line px-2 py-1 text-xs has-checked:border-2 has-checked:border-ink has-checked:font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink has-focus-visible:outline-solid"
        >
          <RadioInput name={name} value={option.value} selected={value} onChange={onChange} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

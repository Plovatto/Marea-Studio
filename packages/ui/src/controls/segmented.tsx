import { useId, type ReactNode } from 'react';
import { RadioInput } from './radio-input.tsx';

interface SegmentedProps<Value extends string> {
  label: string;
  value: NoInfer<Value>;
  options: readonly {
    readonly value: Value;
    readonly label: string;
    readonly icon?: ReactNode;
  }[];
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
    <fieldset className="flex gap-0.5 rounded-xl bg-s2 p-[3px]">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex h-[33px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-[11px] text-[12.5px] font-medium text-muted has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-[0_1px_3px_rgba(20,18,30,0.12)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
        >
          <RadioInput name={name} value={option.value} selected={value} onChange={onChange} />
          <span aria-hidden="true">{option.icon}</span>
          <span className="grid">
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 h-0 overflow-hidden font-semibold"
            >
              {option.label}
            </span>
            <span className="col-start-1 row-start-1">{option.label}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

import { useId, type ReactNode } from 'react';
import { RadioInput } from './radio-input.tsx';

interface SegmentedProps<Value extends string> {
  label: string;
  showLabel?: boolean;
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
  showLabel = false,
  value,
  options,
  onChange,
}: Readonly<SegmentedProps<Value>>) {
  const name = useId();
  return (
    <fieldset>
      <legend className={showLabel ? 'mb-2.5 text-xs font-semibold text-text-2' : 'sr-only'}>
        {label}
      </legend>
      <div className="flex flex-wrap gap-0.5 rounded-[11px] bg-s2 p-[3px]">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex h-[34px] min-w-0 flex-[1_1_auto] cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-2.5 text-[12.5px] font-medium whitespace-nowrap text-muted has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-[0_1px_3px_rgba(0,0,0,0.15)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <RadioInput name={name} value={option.value} selected={value} onChange={onChange} />
            {option.icon ? <span aria-hidden="true">{option.icon}</span> : null}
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
      </div>
    </fieldset>
  );
}

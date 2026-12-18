import { useId } from 'react';
import { RadioInput } from './radio-input.tsx';

interface OptionBarProps<Value extends string> {
  label: string;
  value: NoInfer<Value>;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
}

export function OptionBar<Value extends string>({
  label,
  value,
  options,
  onChange,
}: Readonly<OptionBarProps<Value>>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2.5 text-xs font-semibold text-text-2">{label}</legend>
      <div className="flex flex-wrap gap-0.5 rounded-[11px] bg-s2 p-[3px]">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex h-[34px] min-w-0 flex-[1_1_auto] cursor-pointer items-center justify-center rounded-[9px] px-[10px] text-[12.5px] font-medium whitespace-nowrap text-muted has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-[0_1px_3px_rgba(0,0,0,0.15)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <RadioInput name={name} value={option.value} selected={value} onChange={onChange} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

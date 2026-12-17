import { useId, type ReactNode } from 'react';

interface ChoiceGridProps<Value extends string> {
  label: string;
  value: NoInfer<Value>;
  options: readonly {
    readonly value: Value;
    readonly label: string;
    readonly preview: ReactNode;
  }[];
  onChange: (value: Value) => void;
}

export function ChoiceGrid<Value extends string>({
  label,
  value,
  options,
  onChange,
}: Readonly<ChoiceGridProps<Value>>) {
  const name = useId();
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="grid cursor-pointer content-between gap-1 rounded-lg border-2 border-transparent p-1 text-center text-xs has-checked:border-action has-focus-visible:outline-2 has-focus-visible:outline-ink"
        >
          <input
            type="radio"
            className="sr-only"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => {
              onChange(option.value);
            }}
          />
          <span aria-hidden="true">{option.preview}</span>
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

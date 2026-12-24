import { CHIP_CLASS } from './chips.tsx';

interface ToggleChipsProps {
  label: string;
  values: readonly string[];
  options: readonly { readonly value: string; readonly label: string }[];
  full: boolean;
  fullHint: string;
  disabled?: boolean;
  onToggle: (value: string) => void;
}

export function ToggleChips({
  label,
  values,
  options,
  full,
  fullHint,
  disabled = false,
  onToggle,
}: Readonly<ToggleChipsProps>) {
  return (
    <fieldset className="grid min-w-0 gap-1.5">
      <legend className="mb-1.5 text-xs font-semibold text-text-2">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = values.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              disabled={disabled || (full && !on)}
              onClick={() => {
                onToggle(option.value);
              }}
              className={`${CHIP_CLASS} min-h-11 wrap-anywhere disabled:cursor-not-allowed disabled:border-dashed`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={full ? 'text-xs text-text-2' : 'sr-only'}>
        {full ? fullHint : ''}
      </p>
    </fieldset>
  );
}

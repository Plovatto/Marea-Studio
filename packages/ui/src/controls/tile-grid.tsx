import { useId, type ReactNode } from 'react';
import { RadioInput } from './radio-input.tsx';

interface TileGridProps<Value extends string> {
  label: string;
  value: NoInfer<Value>;
  min: number;
  compact?: boolean;
  options: readonly {
    readonly value: Value;
    readonly label: string;
    readonly preview: ReactNode;
  }[];
  onChange: (value: Value) => void;
}

const TILE =
  'cursor-pointer rounded-xl border-[1.5px] border-line bg-surface text-center text-[11.5px] font-medium text-text-2 has-checked:border-[#0e6e78] has-checked:bg-acbg has-checked:font-semibold has-checked:text-actx has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink';

export function TileGrid<Value extends string>({
  label,
  value,
  min,
  compact,
  options,
  onChange,
}: Readonly<TileGridProps<Value>>) {
  const name = useId();
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-4 text-xs font-semibold text-text-2">{label}</legend>
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${String(min)}px, 1fr))` }}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={`${TILE} ${compact ? 'grid h-10 place-items-center rounded-[10px] text-lg' : 'flex w-full flex-col items-stretch gap-1.5 p-2'}`}
          >
            <RadioInput name={name} value={option.value} selected={value} onChange={onChange} />
            <span aria-hidden="true">{option.preview}</span>
            <span className={compact ? 'sr-only' : undefined}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

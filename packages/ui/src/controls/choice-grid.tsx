import { useId, type ReactNode } from 'react';
import { RadioInput } from './radio-input.tsx';

interface ChoiceGridProps<Value extends string> {
  label: string;
  value: NoInfer<Value>;
  min?: number;
  compact?: boolean;
  options: readonly {
    readonly value: Value;
    readonly label: string;
    readonly preview: ReactNode;
  }[];
  onChange: (value: Value) => void;
}

const FOCUS = 'has-focus-visible:outline-2 has-focus-visible:outline-ink';

const TILE = `cursor-pointer rounded-xl border-[1.5px] border-line bg-surface text-center text-[11.5px] font-medium text-text-2 has-checked:border-[#0e6e78] has-checked:bg-acbg has-checked:font-semibold has-checked:text-actx has-focus-visible:outline-offset-2 ${FOCUS}`;

export function ChoiceGrid<Value extends string>({
  label,
  value,
  min,
  compact,
  options,
  onChange,
}: Readonly<ChoiceGridProps<Value>>) {
  const name = useId();
  const tiles = min !== undefined;
  return (
    <fieldset className={tiles ? 'grid gap-4' : 'grid grid-cols-2 gap-2'}>
      <legend
        className={tiles ? 'mb-4 text-xs font-semibold text-text-2' : 'mb-2 text-sm font-medium'}
      >
        {label}
      </legend>
      <div
        className={tiles ? 'grid gap-1.5' : 'contents'}
        style={
          tiles
            ? { gridTemplateColumns: `repeat(auto-fill, minmax(${String(min)}px, 1fr))` }
            : undefined
        }
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={
              tiles
                ? `${TILE} ${compact ? 'grid h-10 place-items-center rounded-[10px] text-lg' : 'flex w-full flex-col items-stretch gap-1.5 p-2'}`
                : `grid cursor-pointer content-between gap-1 rounded-lg border-2 border-transparent p-1 text-center text-xs has-checked:border-actx ${FOCUS}`
            }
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

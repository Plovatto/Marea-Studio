import { useId, type ReactNode } from 'react';
import { RadioInput } from './radio-input.tsx';

const LOOKS = {
  kit: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2',
    tile: 'p-1.5',
    label: 'px-0.5 text-left text-xs font-semibold',
  },
  button: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5',
    tile: 'p-1.5',
    label: '',
  },
  card: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(86px,1fr))] gap-1.5',
    tile: 'p-1.5',
    label: 'text-[11px]',
  },
  swatch: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-1.5',
    tile: 'items-center px-1 py-2',
    label: '',
  },
  icon: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(38px,1fr))] gap-1.5',
    tile: 'h-10 items-center justify-center rounded-[10px] p-0 text-lg',
    label: 'sr-only',
  },
  shape: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(50px,1fr))] gap-1.5',
    tile: 'items-center px-1 py-2',
    label: '',
  },
} as const;

interface ChoiceGridProps<Value extends string> {
  label: string;
  look: keyof typeof LOOKS;
  showLabel?: boolean;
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
  look,
  showLabel = false,
  value,
  options,
  onChange,
}: Readonly<ChoiceGridProps<Value>>) {
  const name = useId();
  const classes = LOOKS[look];
  return (
    <fieldset>
      <legend className={showLabel ? 'mb-2.5 text-xs font-semibold text-text-2' : 'sr-only'}>
        {label}
      </legend>
      <div className={`grid ${classes.grid}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex w-full cursor-pointer flex-col items-stretch gap-1.5 rounded-xl border-[1.5px] border-line bg-surface text-center text-[11.5px] font-medium text-text-2 has-checked:border-action has-checked:bg-acbg has-checked:font-semibold has-checked:text-actx has-focus-visible:outline-2 has-focus-visible:outline-ink ${classes.tile}`}
          >
            <RadioInput name={name} value={option.value} selected={value} onChange={onChange} />
            <span aria-hidden="true" className="block">
              {option.preview}
            </span>
            <span className={classes.label}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

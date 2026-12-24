import { Fragment, useId, type ReactNode } from 'react';
import { RadioInput } from './radio-input.tsx';

const LOOKS = {
  kit: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2',
    tile: 'flex-col items-stretch gap-1.5 p-1.5 text-center',
    label: 'px-0.5 text-left text-xs font-semibold',
  },
  button: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5',
    tile: 'flex-col items-stretch gap-1.5 p-1.5 text-center',
    label: '',
  },
  card: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(86px,1fr))] gap-1.5',
    tile: 'flex-col items-stretch gap-1.5 p-1.5 text-center',
    label: 'text-[11px]',
  },
  entrance: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(86px,1fr))] gap-1.5',
    tile: 'flex-col items-stretch gap-1.5 p-1.5 text-center',
    label: '',
  },
  loop: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-1.5',
    tile: 'flex-col items-stretch gap-1.5 p-1.5 text-center',
    label: 'text-[11px]',
  },
  fill: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(86px,1fr))] gap-1.5',
    tile: 'flex-col items-stretch gap-1.5 p-2 text-center',
    label: '',
  },
  swatch: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-1.5',
    tile: 'flex-col items-center gap-1.5 px-1 py-2 text-center',
    label: '',
  },
  icon: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(38px,1fr))] gap-1.5',
    tile: 'h-10 items-center justify-center rounded-[10px] p-0 text-lg',
    label: 'sr-only',
  },
  shape: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(50px,1fr))] gap-1.5',
    tile: 'flex-col items-center gap-1.5 px-1 py-2 text-center',
    label: '',
  },
  target: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5',
    tile: 'flex-col-reverse items-start gap-1.5 px-[11px] py-[9px] text-left',
    label: 'text-[11px] font-semibold opacity-75',
  },
  vibe: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(min(150px,100%),1fr))] gap-2',
    tile: 'flex-col items-start gap-[3px] px-[11px] py-2.5 text-left',
    label: 'sr-only',
  },
  pair: {
    grid: 'grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5',
    tile: 'flex-col items-start gap-[3px] px-[11px] py-2.5 text-left',
    label: 'sr-only',
  },
} as const;

interface ChoiceGridProps<Value extends string> {
  label: string;
  look: keyof typeof LOOKS;
  showLabel?: boolean;
  extra?: ReactNode;
  value: NoInfer<Value>;
  options: readonly {
    readonly value: Value;
    readonly label: string;
    readonly preview: ReactNode;
    readonly disabled?: boolean;
    readonly suffix?: ReactNode;
    readonly overlay?: ReactNode;
  }[];
  onChange: (value: Value) => void;
  onReselect?: (value: Value) => void;
}

export function ChoiceGrid<Value extends string>({
  label,
  look,
  showLabel = false,
  extra,
  value,
  options,
  onChange,
  onReselect,
}: Readonly<ChoiceGridProps<Value>>) {
  const name = useId();
  const classes = LOOKS[look];
  return (
    <fieldset className="min-w-0">
      <legend className={showLabel ? 'mb-2.5 text-xs font-semibold text-text-2' : 'sr-only'}>
        {label}
      </legend>
      <div className={`grid ${classes.grid}`}>
        {options.map((option) => {
          const tile = (
            <label
              className={`flex w-full cursor-pointer rounded-xl border-[1.5px] border-line bg-surface text-[11.5px] font-medium text-text-2 has-checked:border-action has-checked:bg-acbg has-checked:font-semibold has-checked:text-actx has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-ink ${classes.tile}`}
            >
              <RadioInput
                name={name}
                value={option.value}
                selected={value}
                disabled={option.disabled ?? false}
                onChange={onChange}
                onReselect={onReselect}
              />
              <span aria-hidden="true" className="block">
                {option.preview}
              </span>
              <span className={classes.label}>
                {option.label}
                {option.suffix}
              </span>
            </label>
          );
          return option.overlay ? (
            <div key={option.value} className="relative min-w-0">
              {tile}
              {option.overlay}
            </div>
          ) : (
            <Fragment key={option.value}>{tile}</Fragment>
          );
        })}
        {extra}
      </div>
    </fieldset>
  );
}

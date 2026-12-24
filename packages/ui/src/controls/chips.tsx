export const CHIP_CLASS =
  'rounded-full border border-line bg-surface px-[11px] py-1.5 text-[12.5px] font-medium text-text-2 aria-pressed:border-[#0e6e78] aria-pressed:bg-acbg aria-pressed:font-semibold aria-pressed:text-actx focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

interface ChipsProps {
  label: string;
  value: string | undefined;
  options: readonly { readonly value: string; readonly label: string }[];
  wrap?: boolean;
  showLabel?: boolean;
  none?: string;
  onChange: (value: string | undefined) => void;
}

export function Chips({
  label,
  value,
  options,
  wrap = false,
  showLabel = true,
  none,
  onChange,
}: Readonly<ChipsProps>) {
  return (
    <fieldset className="grid gap-2">
      <legend className={showLabel ? 'mb-2 text-xs font-semibold text-text-2' : 'sr-only'}>
        {label}
      </legend>
      <div className={`flex gap-[5px] ${wrap ? 'flex-wrap' : 'overflow-x-auto pb-0.5'}`}>
        {options.map((option) => {
          const on = option.value === value;
          const clears = on && none !== undefined && option.value !== none;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() => {
                onChange(on ? undefined : option.value);
              }}
              className={`${CHIP_CLASS} flex-none whitespace-nowrap`}
            >
              {option.label}
              {clears ? <span aria-hidden="true">{'  ×'}</span> : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

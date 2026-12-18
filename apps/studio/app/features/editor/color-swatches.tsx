interface ColorSwatchesProps {
  label: string;
  note?: string;
  value: string;
  options: readonly { readonly value: string; readonly label: string }[];
  onChange: (value: string) => void;
}

export function ColorSwatches({
  label,
  note,
  value,
  options,
  onChange,
}: Readonly<ColorSwatchesProps>) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-xs font-semibold text-text-2">
        {label}
        {note ? <span className="font-normal text-muted"> {note}</span> : null}
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        {options.map((option) => {
          const on = option.value.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              aria-label={option.label}
              title={option.label}
              className={`size-[30px] rounded-full border-0 ${on ? 'shadow-[0_0_0_2px_var(--marea-panel),0_0_0_4px_var(--marea-ink)]' : 'shadow-[inset_0_0_0_1px_rgba(127,127,127,0.35)]'}`}
              style={{ background: option.value }}
              onClick={() => {
                onChange(option.value);
              }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}

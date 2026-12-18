import { useId } from 'react';

interface SwitchProps {
  label: string;
  decoration?: string;
  hint?: string;
  strong?: boolean;
  large?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({
  label,
  decoration = '',
  hint,
  strong,
  large,
  checked,
  onChange,
}: Readonly<SwitchProps>) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2.5">
      <span className="flex flex-col gap-0.5">
        <span
          aria-hidden="true"
          className={`${large ? 'text-[13px]' : 'text-[12.5px]'} ${strong ? 'font-semibold' : 'font-medium'}`}
        >
          {label}
          {decoration}
        </span>
        {hint ? (
          <span id={`${id}-hint`} className="text-xs text-muted">
            {hint}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`flex h-6 w-10 flex-none rounded-full border-0 p-[3px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${checked ? 'justify-end bg-action' : 'justify-start bg-line-strong'}`}
        onClick={() => {
          onChange(!checked);
        }}
      >
        <span className="block size-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
      </button>
    </div>
  );
}

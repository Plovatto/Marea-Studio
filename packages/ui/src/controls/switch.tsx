import { useId } from 'react';

interface SwitchProps {
  label: string;
  hint?: string;
  strong?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, hint, strong, checked, onChange }: Readonly<SwitchProps>) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2.5">
      <span className="flex flex-col gap-0.5">
        <span
          id={`${id}-label`}
          className={`text-[13px] ${strong ? 'font-semibold' : 'font-medium'}`}
        >
          {label}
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
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => {
          onChange(!checked);
        }}
        className={`flex h-6 w-10 flex-none rounded-full p-[3px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${checked ? 'justify-end bg-[#0e6e78]' : 'justify-start bg-line-strong'}`}
      >
        <span className="block size-[18px] rounded-full bg-[#fffffe] shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
      </button>
    </div>
  );
}

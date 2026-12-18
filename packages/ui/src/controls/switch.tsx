interface SwitchProps {
  label: string;
  decoration?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, decoration = '', checked, onChange }: Readonly<SwitchProps>) {
  return (
    <div className="flex items-center justify-between gap-2.5">
      <span aria-hidden="true" className="text-[12.5px] font-medium">
        {label}
        {decoration}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`flex h-6 w-10 flex-none rounded-full border-0 p-[3px] transition-colors duration-200 ${checked ? 'justify-end bg-action' : 'justify-start bg-line-strong'}`}
        onClick={() => {
          onChange(!checked);
        }}
      >
        <span className="block size-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
      </button>
    </div>
  );
}

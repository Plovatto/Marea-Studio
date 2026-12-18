interface InspectorHeaderProps {
  kicker: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
}

export function InspectorHeader({
  kicker,
  title,
  closeLabel,
  onClose,
}: Readonly<InspectorHeaderProps>) {
  return (
    <div className="flex items-start justify-between gap-2.5 pt-3.5 pr-3.5 pb-2.5 pl-4">
      <div className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">
          {kicker}
        </span>
        <h2 className="text-base font-bold break-words">{title}</h2>
      </div>
      <button
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
        className="grid size-8 flex-none place-items-center rounded-[9px] border border-line bg-surface hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

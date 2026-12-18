import { useId, type ReactNode } from 'react';

interface AccordionGroupProps {
  title: string;
  hint?: string | undefined;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function AccordionGroup({
  title,
  hint,
  open,
  onToggle,
  children,
}: Readonly<AccordionGroupProps>) {
  const id = useId();
  const bodyId = `${id}-body`;
  const titleId = `${id}-title`;
  const hintId = `${id}-hint`;
  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-surface shadow-[0_1px_2px_rgba(20,18,30,0.04)]">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          aria-labelledby={titleId}
          aria-describedby={hint ? hintId : undefined}
          className="flex w-full items-center justify-between gap-2.5 border-0 bg-transparent px-3.5 py-[13px] text-left"
          onClick={onToggle}
        >
          <span className="flex min-w-0 flex-col gap-0.5 text-[13.5px] font-semibold text-ink">
            <span id={titleId}>{title}</span>
            {hint ? (
              <span id={hintId} className="truncate text-[11.5px] font-normal text-muted">
                {hint}
              </span>
            ) : null}
          </span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className={`flex-none text-muted transition-transform duration-[250ms] ${open ? 'rotate-180' : ''}`}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </h3>
      {open ? (
        <div id={bodyId} className="flex flex-col gap-2.5 px-3.5 pt-0.5 pb-3.5">
          {children}
        </div>
      ) : null}
    </section>
  );
}

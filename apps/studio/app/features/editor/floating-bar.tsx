import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';

interface BarButtonProps {
  label: string;
  title?: string;
  shortcut?: string;
  danger?: boolean;
  active: boolean;
  onFocus: () => void;
  onClick: () => void;
  children: ReactNode;
}

export function BarButton({
  label,
  title,
  shortcut,
  danger,
  active,
  onFocus,
  onClick,
  children,
}: Readonly<BarButtonProps>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      aria-keyshortcuts={shortcut}
      tabIndex={active ? 0 : -1}
      onFocus={onFocus}
      onClick={onClick}
      className={`inline-flex h-[30px] items-center justify-center rounded-lg border-0 bg-transparent text-xs focus-visible:outline-2 focus-visible:outline-white ${danger ? 'w-[30px] text-[13px] text-[#ff9b95]' : 'px-2.5 font-medium text-white'}`}
    >
      {children}
    </button>
  );
}

export function useBarSlots(slots: readonly string[]) {
  const [active, setActive] = useState(0);
  const focused = Math.min(active, slots.length - 1);
  return (id: string) => {
    const index = slots.indexOf(id);
    return {
      active: focused === index,
      onFocus: () => {
        setActive(index);
      },
    };
  };
}

interface FloatingBarProps {
  label: string;
  style: CSSProperties;
  marker?: string;
  children: ReactNode;
}

export function FloatingBar({ label, style, marker, children }: Readonly<FloatingBarProps>) {
  const bar = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const buttons = Array.from(bar.current?.querySelectorAll('button') ?? []);
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (index === -1) return;
    const last = buttons.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    buttons[target]?.focus();
  };

  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label={label}
      data-edit-ui
      data-bar={marker}
      onKeyDown={onKeyDown}
      style={style}
      className="absolute z-[14] flex gap-0.5 rounded-[11px] bg-[#1b1a1f] p-1 font-[Figtree,sans-serif] whitespace-nowrap shadow-[0_10px_24px_rgba(0,0,0,0.3)]"
    >
      {children}
    </div>
  );
}

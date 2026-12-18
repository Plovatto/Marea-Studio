import { createTranslator, studio, type Locale } from '@marea/i18n';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Box } from './use-part-box.ts';

const t = createTranslator(studio);

interface PartBarProps {
  locale: Locale;
  box: Box;
  name: string;
  primary: { label: string; shortcut: string; onClick: () => void };
  onAnimate: (() => void) | undefined;
  onRemove: (() => void) | undefined;
}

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

function BarButton({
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

export function PartBar({
  locale,
  box,
  name,
  primary,
  onAnimate,
  onRemove,
}: Readonly<PartBarProps>) {
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const remove = t(locale, 'partRemove');
  const removeIndex = onAnimate ? 2 : 1;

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
      aria-label={t(locale, 'partBar', { part: name })}
      data-edit-ui
      onKeyDown={onKeyDown}
      style={{
        left: box.left + box.width / 2,
        top: box.top,
        transform: 'translate(-50%, calc(-100% - 8px))',
      }}
      className="absolute z-[14] flex gap-0.5 rounded-[11px] bg-[#1b1a1f] p-1 font-[Figtree,sans-serif] whitespace-nowrap shadow-[0_10px_24px_rgba(0,0,0,0.3)]"
    >
      <BarButton
        label={primary.label}
        shortcut={primary.shortcut}
        active={active === 0}
        onFocus={() => {
          setActive(0);
        }}
        onClick={primary.onClick}
      >
        {primary.label}
      </BarButton>
      {onAnimate ? (
        <BarButton
          label={t(locale, 'partAnimate')}
          active={active === 1}
          onFocus={() => {
            setActive(1);
          }}
          onClick={onAnimate}
        >
          {t(locale, 'partAnimate')}
        </BarButton>
      ) : null}
      {onRemove ? (
        <BarButton
          label={t(locale, 'partRemoveNamed', { part: name })}
          title={remove}
          shortcut="Delete"
          danger
          active={active === removeIndex}
          onFocus={() => {
            setActive(removeIndex);
          }}
          onClick={onRemove}
        >
          <span aria-hidden="true">✕</span>
        </BarButton>
      ) : null}
    </div>
  );
}

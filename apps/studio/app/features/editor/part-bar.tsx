import { createTranslator, studio, type Locale } from '@marea/i18n';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Box } from './use-part-box.ts';
import type { PartMove } from './use-part-move.ts';

const t = createTranslator(studio);

interface PartBarProps {
  locale: Locale;
  box: Box;
  name: string;
  primary: { label: string; shortcut: string; onClick: () => void };
  onAnimate: (() => void) | undefined;
  move: PartMove | undefined;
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
  move,
  onRemove,
}: Readonly<PartBarProps>) {
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const remove = t(locale, 'partRemove');
  const slots = [
    'primary',
    ...(onAnimate ? ['animate'] : []),
    ...(move ? ['move'] : []),
    ...(move?.moved ? ['reset'] : []),
    ...(onRemove ? ['remove'] : []),
  ];
  const focused = Math.min(active, slots.length - 1);
  const slot = (id: string) => {
    const index = slots.indexOf(id);
    return {
      active: focused === index,
      onFocus: () => {
        setActive(index);
      },
    };
  };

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
        {...slot('primary')}
        onClick={primary.onClick}
      >
        {primary.label}
      </BarButton>
      {onAnimate ? (
        <BarButton label={t(locale, 'partAnimate')} {...slot('animate')} onClick={onAnimate}>
          {t(locale, 'partAnimate')}
        </BarButton>
      ) : null}
      {move ? (
        <button
          type="button"
          data-move
          aria-label={t(locale, 'partMoveNamed', { part: name })}
          aria-pressed={move.controls.pressed}
          title={t(locale, 'partMoveHint')}
          tabIndex={slot('move').active ? 0 : -1}
          onFocus={slot('move').onFocus}
          onPointerDown={move.controls.onPointerDown}
          onPointerMove={move.controls.onPointerMove}
          onPointerUp={move.controls.onPointerUp}
          onPointerCancel={move.controls.onPointerCancel}
          onLostPointerCapture={move.controls.onLostPointerCapture}
          onClick={move.controls.onClick}
          onKeyDown={move.controls.onKeyDown}
          onBlur={move.controls.onBlur}
          className="inline-flex h-[30px] cursor-grab touch-none items-center rounded-lg border-0 bg-[rgba(255,255,255,0.12)] px-2.5 text-xs font-semibold text-white select-none focus-visible:outline-2 focus-visible:outline-white active:cursor-grabbing aria-pressed:bg-[rgba(255,255,255,0.24)]"
        >
          ✥ {t(locale, 'partMove')}
        </button>
      ) : null}
      {move?.moved ? (
        <BarButton label={t(locale, 'partReset')} {...slot('reset')} onClick={move.onReset}>
          {t(locale, 'partReset')}
        </BarButton>
      ) : null}
      {onRemove ? (
        <BarButton
          label={t(locale, 'partRemoveNamed', { part: name })}
          title={remove}
          shortcut="Delete"
          danger
          {...slot('remove')}
          onClick={onRemove}
        >
          <span aria-hidden="true">✕</span>
        </BarButton>
      ) : null}
    </div>
  );
}

import { createTranslator, studio, type Locale } from '@marea/i18n';
import { BarButton, FloatingBar, useBarSlots } from './floating-bar.tsx';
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

export function PartBar({
  locale,
  box,
  name,
  primary,
  onAnimate,
  move,
  onRemove,
}: Readonly<PartBarProps>) {
  const remove = t(locale, 'partRemove');
  const slots = [
    'primary',
    ...(onAnimate ? ['animate'] : []),
    ...(move ? ['move'] : []),
    ...(move?.moved ? ['reset'] : []),
    ...(onRemove ? ['remove'] : []),
  ];
  const slot = useBarSlots(slots);

  return (
    <FloatingBar
      label={t(locale, 'partBar', { part: name })}
      style={{
        left: box.left + box.width / 2,
        top: box.top,
        transform: 'translate(-50%, calc(-100% - 8px))',
      }}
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
    </FloatingBar>
  );
}

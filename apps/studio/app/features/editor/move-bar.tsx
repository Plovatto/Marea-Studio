import { createTranslator, phone, type Locale } from '@marea/i18n';
import { useEffect, useId, useRef } from 'react';
import type { MoveMode } from './phone-context.ts';

const t = createTranslator(phone);

const BUTTON =
  'min-h-11 rounded-[11px] px-4 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink';

const ARROW =
  'grid size-11 place-items-center rounded-[11px] border border-line bg-panel text-lg leading-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink';

const ARROWS = [
  { key: 'nudgeLeft', glyph: '←', dx: -1, dy: 0 },
  { key: 'nudgeUp', glyph: '↑', dx: 0, dy: -1 },
  { key: 'nudgeDown', glyph: '↓', dx: 0, dy: 1 },
  { key: 'nudgeRight', glyph: '→', dx: 1, dy: 0 },
] as const;

interface MoveBarProps {
  locale: Locale;
  move: MoveMode;
}

export function MoveBar({ locale, move }: Readonly<MoveBarProps>) {
  const done = useRef<HTMLButtonElement>(null);
  const hintId = useId();

  useEffect(() => {
    done.current?.focus({ preventScroll: true });
    return () => {
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>('[data-action^="move"]')
          ?.focus({ preventScroll: true });
      });
    };
  }, []);

  return (
    <div
      role="group"
      aria-label={t(locale, 'moveStart')}
      aria-describedby={hintId}
      data-move-bar
      className="flex flex-none flex-wrap items-center gap-2 border-t border-line bg-surface px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <p id={hintId} className="sr-only">
        {t(locale, 'moveHint')}
      </p>
      <div className="flex gap-1.5">
        {ARROWS.map((arrow) => (
          <button
            key={arrow.key}
            type="button"
            aria-label={t(locale, arrow.key)}
            title={t(locale, arrow.key)}
            onClick={() => {
              move.nudge.current?.(arrow.dx, arrow.dy);
            }}
            className={ARROW}
          >
            <span aria-hidden="true">{arrow.glyph}</span>
          </button>
        ))}
      </div>
      <div className="ml-auto flex gap-2">
        <button
          type="button"
          onClick={() => {
            move.stop(false);
          }}
          className={`${BUTTON} border border-line bg-panel`}
        >
          {t(locale, 'moveCancel')}
        </button>
        <button
          ref={done}
          type="button"
          onClick={() => {
            move.stop(true);
          }}
          className={`${BUTTON} bg-action text-on-action`}
        >
          {t(locale, 'moveDone')}
        </button>
      </div>
    </div>
  );
}

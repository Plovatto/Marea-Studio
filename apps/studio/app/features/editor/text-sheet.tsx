import { createTranslator, phone, type Locale } from '@marea/i18n';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { useLiftAbove, type Anchor } from './use-lift-above.ts';
import { useSheetHistory } from './use-sheet-history.ts';
import { useSwipeClose } from './use-swipe-close.ts';
import { useViewportBox } from './use-viewport-box.ts';

const t = createTranslator(phone);

const BUTTON =
  'min-h-11 rounded-[11px] px-4 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink';

const keepFocus = (event: MouseEvent) => {
  if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault();
};

interface TextSheetProps {
  locale: Locale;
  label: string;
  anchor: Anchor;
  onSave: () => void;
  onCancel: () => void;
  children: ReactNode;
}

export function TextSheet({
  locale,
  label,
  anchor,
  onSave,
  onCancel,
  children,
}: Readonly<TextSheetProps>) {
  const sheet = useRef<HTMLDivElement>(null);
  const viewport = useViewportBox();
  const { enter, leave } = useSheetHistory(onSave);
  const swipe = useSwipeClose(onSave);
  useLiftAbove(sheet, anchor, viewport?.inset ?? 0);

  useEffect(() => {
    enter();
    return leave;
  }, [enter, leave]);

  return (
    <div
      ref={sheet}
      role="dialog"
      aria-label={label}
      data-edit-ui
      data-text-sheet
      onMouseDown={keepFocus}
      style={{
        bottom: viewport?.inset,
        transform: swipe.drag > 0 ? `translateY(${String(swipe.drag)}px)` : undefined,
      }}
      className="fixed inset-x-0 bottom-0 z-[46] mx-auto grid max-w-[640px] gap-2 rounded-t-[18px] border border-b-0 border-line bg-panel px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] font-[Figtree,sans-serif] text-ink shadow-[0_-12px_40px_rgba(20,18,30,0.28)]"
    >
      <div
        {...swipe.handlers}
        title={t(locale, 'handle')}
        className="flex cursor-grab touch-none flex-col items-start gap-1.5 py-1 select-none"
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-line" />
        <div className="flex w-full items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{label}</p>
          <button
            type="button"
            onClick={onCancel}
            className={`${BUTTON} border border-line bg-surface`}
          >
            {t(locale, 'cancel')}
          </button>
          <button
            type="button"
            onClick={onSave}
            className={`${BUTTON} bg-action px-5 text-on-action`}
          >
            {t(locale, 'save')}
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

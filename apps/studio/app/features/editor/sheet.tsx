import { createTranslator, phone, type Locale } from '@marea/i18n';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useLatest } from './use-latest.ts';
import { useViewportBox, type ViewportBox } from './use-viewport-box.ts';

const t = createTranslator(phone);

const CLOSE_DRAG = 96;
const SHEET_RATIO = 0.92;
const PEEK_RATIO = 0.58;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const SHEET_TARGETS = [
  '[&_button:not([role=switch],[data-reach])]:min-h-11 [&_button:not([role=switch],[data-reach])]:min-w-11',
  "[&_:is([role=switch],[data-reach])]:relative [&_:is([role=switch],[data-reach])]:after:absolute [&_:is([role=switch],[data-reach])]:after:top-1/2 [&_:is([role=switch],[data-reach])]:after:left-1/2 [&_:is([role=switch],[data-reach])]:after:size-11 [&_:is([role=switch],[data-reach])]:after:-translate-x-1/2 [&_:is([role=switch],[data-reach])]:after:-translate-y-1/2 [&_:is([role=switch],[data-reach])]:after:content-['']",
  '[&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_summary]:min-h-11 [&_select]:min-h-11 [&_textarea]:min-h-11',
  '[&_input[type=color]]:h-11 [&_input[type=range]]:min-h-11',
  '[&_label:has(:is(input[type=checkbox],input[type=radio],input[type=file],input[type=color]))]:min-h-11 [&_label:has(:is(input[type=checkbox],input[type=radio],input[type=file],input[type=color]))]:items-center [&_label:has(input[type=color])]:min-w-11',
  '[&_input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color])]:min-h-11',
].join(' ');

const ratioOf = (peek: boolean) => (peek ? PEEK_RATIO : SHEET_RATIO);

const limitOf = (viewport: ViewportBox | null, peek: boolean) =>
  viewport ? Math.round(viewport.height * ratioOf(peek)) : undefined;

function reachable(root: HTMLElement | null) {
  return Array.from(root?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
    (element) => !element.closest('[hidden], [inert]') && element.getClientRects().length > 0,
  );
}

function trapTab(event: KeyboardEvent, root: HTMLElement | null) {
  const items = reachable(root);
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

interface SheetProps {
  locale: Locale;
  label: string;
  onClose: () => void;
  peek?: boolean;
  open?: boolean;
  returnTo?: Element | null;
  notice?: ReactNode;
  toast?: ReactNode;
  children: ReactNode;
}

export function Sheet({
  locale,
  label,
  onClose,
  peek = false,
  open = true,
  returnTo = null,
  notice = null,
  toast = null,
  children,
}: Readonly<SheetProps>) {
  const dialog = useRef<HTMLDivElement>(null);
  const grab = useRef<{ pointer: number; y: number } | null>(null);
  const [drag, setDrag] = useState(0);
  const viewport = useViewportBox();
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const before = returnTo;
    const node = dialog.current;
    (node?.querySelector<HTMLElement>('[data-autofocus]') ?? node)?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, [open, returnTo]);

  useEffect(() => {
    const active = document.activeElement;
    if (viewport && active instanceof HTMLElement && dialog.current?.contains(active)) {
      active.scrollIntoView({ block: 'nearest' });
    }
  }, [viewport]);

  const close = useLatest(onClose);

  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return undefined;
    const observer = new MutationObserver(() => {
      if (document.activeElement === document.body) node.focus({ preventScroll: true });
    });
    observer.observe(node, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      close.current();
    };
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('keydown', onEscape);
    };
  }, [open, close]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Tab') trapTab(event, dialog.current);
  };

  const onDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { pointer: event.pointerId, y: event.clientY };
  };

  const onMove = (event: PointerEvent<HTMLElement>) => {
    const current = grab.current;
    if (current?.pointer !== event.pointerId) return;
    setDrag(Math.max(0, Math.round(event.clientY - current.y)));
  };

  const onUp = (event: PointerEvent<HTMLElement>) => {
    const current = grab.current;
    if (current?.pointer !== event.pointerId) return;
    grab.current = null;
    const far = event.clientY - current.y > CLOSE_DRAG;
    setDrag(0);
    if (far && event.type === 'pointerup') onClose();
  };

  return (
    <div data-sheet hidden={!open} className="fixed inset-0 z-50">
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 ${peek ? '' : 'bg-[rgba(20,18,30,0.45)]'}`}
      />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        style={{
          transform: drag > 0 ? `translateY(${String(drag)}px)` : undefined,
          bottom: viewport?.inset,
          maxHeight: limitOf(viewport, peek),
        }}
        className={`absolute inset-x-0 bottom-0 mx-auto flex ${peek ? 'max-h-[58dvh]' : 'max-h-[92dvh]'} w-full max-w-[640px] flex-col rounded-t-[18px] border border-b-0 border-line bg-panel text-ink shadow-[0_-12px_40px_rgba(20,18,30,0.28)] outline-none`}
      >
        <div className="flex items-center gap-2 border-b border-line pl-4">
          <div
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            title={t(locale, 'handle')}
            className="flex min-w-0 flex-1 cursor-grab touch-none flex-col items-start gap-1.5 py-2.5 select-none"
          >
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-line" />
            <h2 id={titleId} className="max-w-full truncate text-[17px] font-bold">
              {label}
            </h2>
          </div>
          <button
            type="button"
            aria-label={t(locale, 'close')}
            title={t(locale, 'close')}
            onClick={onClose}
            className="grid size-11 flex-none place-items-center rounded-[10px] text-text-2 hover:bg-s3 focus-visible:outline-3 focus-visible:outline-ink"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {notice}
        <div
          className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3.5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] ${SHEET_TARGETS}`}
        >
          {children}
        </div>
      </div>
      {toast}
    </div>
  );
}

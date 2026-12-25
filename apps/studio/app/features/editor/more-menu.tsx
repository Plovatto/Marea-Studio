import { chrome, createTranslator, type Locale } from '@marea/i18n';
import { useCallback, useId, useRef, useState, type ReactNode } from 'react';
import { useDismiss } from './use-dismiss.ts';
import { BAR_BUTTON, Icon } from './view-controls.tsx';

const t = createTranslator(chrome);

interface MoreMenuProps {
  locale: Locale;
  children: ReactNode;
}

export function MoreMenu({ locale, children }: Readonly<MoreMenuProps>) {
  const holder = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  useDismiss(holder, open, close, trigger);

  return (
    <div ref={holder} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={t(locale, 'moreMenu')}
        title={t(locale, 'moreMenu')}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((current) => !current);
        }}
        className={BAR_BUTTON}
      >
        <Icon size={17}>
          <circle cx="5" cy="12" r="1.2" />
          <circle cx="12" cy="12" r="1.2" />
          <circle cx="19" cy="12" r="1.2" />
        </Icon>
      </button>
      <div
        id={panelId}
        data-open={open ? '' : undefined}
        className="absolute top-[46px] right-0 z-40 hidden w-[340px] max-w-[calc(100vw-1rem)] flex-col items-start gap-2 rounded-[14px] border border-line bg-surface p-3 text-sm shadow-[0_18px_44px_rgba(20,18,30,0.14)] data-open:flex"
      >
        {children}
      </div>
    </div>
  );
}

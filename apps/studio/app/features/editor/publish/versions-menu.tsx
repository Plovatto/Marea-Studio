import { chrome, createTranslator, type Locale } from '@marea/i18n';
import { useCallback, useRef, useState } from 'react';
import { useDismiss } from '../shared/index.ts';
import { BAR_BUTTON, Icon } from '../shared/index.ts';

const t = createTranslator(chrome);

const VERSION_LIMIT = 30;

interface VersionsMenuProps {
  locale: Locale;
  count: number;
  onBack: (steps: number) => void;
}

export function VersionsMenu({ locale, count, onBack }: Readonly<VersionsMenuProps>) {
  const holder = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  useDismiss(holder, open, close, trigger);
  const points = Array.from(
    { length: Math.min(count, VERSION_LIMIT) },
    (_, offset) => count - offset,
  );

  return (
    <div ref={holder} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={t(locale, 'versions')}
        title={t(locale, 'versionsTitle')}
        aria-expanded={open}
        aria-controls="versions-list"
        onClick={() => {
          setOpen((current) => !current);
        }}
        className={BAR_BUTTON}
      >
        <Icon size={17}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5M12 7v5l3 2" />
        </Icon>
      </button>
      {open ? (
        <div
          id="versions-list"
          role="group"
          aria-label={t(locale, 'versionsTitle')}
          className="absolute top-[46px] left-0 z-40 flex max-h-[360px] w-[300px] max-w-[calc(100vw-1rem)] flex-col gap-1 overflow-auto rounded-[14px] border border-line bg-surface p-2.5 shadow-[0_18px_44px_rgba(20,18,30,0.14)] [scrollbar-color:var(--marea-line-strong)_transparent] [scrollbar-width:thin]"
        >
          <p className="px-1 pt-0.5 pb-1.5 text-xs text-muted">{t(locale, 'versionsHint')}</p>
          {points.length === 0 ? (
            <p className="p-1 text-[12.5px] text-muted">{t(locale, 'versionsNone')}</p>
          ) : null}
          {points.map((point) => (
            <div key={point} className="flex items-center gap-2 rounded-[9px] px-1.5 py-[7px]">
              <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-action" />
              <span className="min-w-0 flex-1 text-[12.5px]">
                {t(locale, 'versionStep', { n: point })}
              </span>
              <button
                type="button"
                onClick={() => {
                  onBack(count - point + 1);
                  setOpen(false);
                  trigger.current?.focus();
                }}
                className="rounded-lg border border-line bg-surface px-[9px] py-1 text-[11.5px] hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-solid"
              >
                {t(locale, 'versionBack')}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

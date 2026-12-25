import { createTranslator, phone, studio, type Locale } from '@marea/i18n';
import type { ReactNode } from 'react';
import { ADD_ICON, APPEARANCE_ICON, ASSISTANT_ICON, Icon, PAGE_ICON } from './view-controls.tsx';

const t = createTranslator(phone);
const shell = createTranslator(studio);

const SHEET_IDS = ['sections', 'add', 'style', 'ai', 'publish'] as const;
export type SheetId = (typeof SHEET_IDS)[number];

const PUBLISH_ICON = (
  <Icon>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </Icon>
);

const BAR_ICONS: Record<SheetId, ReactNode> = {
  sections: PAGE_ICON,
  add: ADD_ICON,
  style: APPEARANCE_ICON,
  ai: ASSISTANT_ICON,
  publish: PUBLISH_ICON,
};

const barLabel = (locale: Locale, id: SheetId) => {
  if (id === 'add') return shell(locale, 'tabAdd');
  if (id === 'publish') return t(locale, 'barPublish');
  return t(locale, id);
};

export const sheetLabel = (locale: Locale, id: SheetId) =>
  id === 'publish' ? shell(locale, 'publish') : barLabel(locale, id);

const FOCUS =
  'focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-ink';

interface BottomBarProps {
  locale: Locale;
  active: string | null;
  onOpen: (id: SheetId) => void;
}

export function BottomBar({ locale, active, onOpen }: Readonly<BottomBarProps>) {
  return (
    <nav
      aria-label={t(locale, 'barLabel')}
      className="flex flex-none border-t border-line bg-surface pb-[max(0.25rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      {SHEET_IDS.map((id) => (
        <button
          key={id}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={active === id}
          onClick={() => {
            onOpen(id);
          }}
          className={`flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[10.5px] leading-tight font-medium text-text-2 aria-expanded:text-actx ${FOCUS}`}
        >
          <span aria-hidden="true" className="[&_svg]:size-[22px]">
            {BAR_ICONS[id]}
          </span>
          <span className="max-w-full text-center wrap-anywhere">{barLabel(locale, id)}</span>
        </button>
      ))}
    </nav>
  );
}

const UNDO_ICON = (
  <Icon size={20}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icon>
);

const REDO_ICON = (
  <Icon size={20}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Icon>
);

const PREVIEW_ICON = (
  <Icon size={20}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

const MORE_ICON = (
  <Icon size={20}>
    <circle cx="5" cy="12" r="1.2" />
    <circle cx="12" cy="12" r="1.2" />
    <circle cx="19" cy="12" r="1.2" />
  </Icon>
);

const BUTTON = `grid size-11 flex-none place-items-center rounded-[11px] text-ink hover:bg-s3 disabled:opacity-40 aria-pressed:bg-acbg aria-pressed:text-actx ${FOCUS}`;

interface TopBarProps {
  locale: Locale;
  name: string;
  status: string | null;
  canUndo: boolean;
  canRedo: boolean;
  previewing: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onPreview: () => void;
  onMore: () => void;
}

export function TopBar({
  locale,
  name,
  status,
  canUndo,
  canRedo,
  previewing,
  onUndo,
  onRedo,
  onPreview,
  onMore,
}: Readonly<TopBarProps>) {
  return (
    <header
      aria-label={t(locale, 'topLabel')}
      className="flex flex-none items-center gap-0.5 border-b border-line bg-surface pt-[env(safe-area-inset-top)] pr-[max(0.375rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
    >
      <div className="min-w-0 flex-1 py-1.5">
        <h1 title={name} className="truncate text-[14px] leading-tight font-semibold">
          {name}
        </h1>
        <p role="status" className="truncate text-[11px] leading-tight text-muted">
          {status}
        </p>
      </div>
      <button
        type="button"
        aria-label={shell(locale, 'undo')}
        title={shell(locale, 'undo')}
        disabled={!canUndo}
        onClick={onUndo}
        className={BUTTON}
      >
        {UNDO_ICON}
      </button>
      <button
        type="button"
        aria-label={shell(locale, 'redo')}
        title={shell(locale, 'redo')}
        disabled={!canRedo}
        onClick={onRedo}
        className={BUTTON}
      >
        {REDO_ICON}
      </button>
      <button
        type="button"
        aria-label={t(locale, 'preview')}
        title={t(locale, 'preview')}
        aria-pressed={previewing}
        onClick={onPreview}
        className={BUTTON}
      >
        {PREVIEW_ICON}
      </button>
      <button
        type="button"
        aria-label={t(locale, 'more')}
        title={t(locale, 'more')}
        aria-haspopup="dialog"
        onClick={onMore}
        className={BUTTON}
      >
        {MORE_ICON}
      </button>
    </header>
  );
}

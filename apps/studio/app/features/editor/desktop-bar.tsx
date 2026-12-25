import { createTranslator, phone, studio, type Locale } from '@marea/i18n';
import { MareaLogo } from '@marea/ui';
import type { ReactNode } from 'react';
import { numberFormat } from '../../lib/number-format.ts';
import type { Device } from './layout-prefs.ts';
import { BAR_BUTTON, DeviceSwitch, Icon } from './view-controls.tsx';

const t = createTranslator(studio);
const tPhone = createTranslator(phone);

interface DesktopBarProps {
  locale: Locale;
  name: string;
  status: string | null;
  device: Device;
  onDevice: (device: Device) => void;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  previewing: boolean;
  onPreview: () => void;
  search: ReactNode;
  versions: ReactNode;
  tools: ReactNode;
  publish: ReactNode;
}

export function DesktopBar({
  locale,
  name,
  status,
  device,
  onDevice,
  zoom,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  previewing,
  onPreview,
  search,
  versions,
  tools,
  publish,
}: Readonly<DesktopBarProps>) {
  return (
    <header
      data-editor-chrome
      className="flex min-h-[61px] flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-line bg-surface px-3.5 py-[9px]"
    >
      <div className="flex min-w-[26rem] flex-[1_1_26rem] items-center gap-2.5">
        <span className="shrink-0 text-[0.8125rem] [&_svg]:size-[30px]">
          <MareaLogo />
        </span>
        <span aria-hidden="true" className="h-[22px] w-px bg-line" />
        <a href="/" className="shrink-0 text-[13.5px] whitespace-nowrap underline">
          {t(locale, 'backToSites')}
        </a>
        <h1 title={name} className="min-w-8 flex-1 truncate text-[13.5px] font-medium">
          {name}
        </h1>
        <p role="status" title={status ?? undefined} className="w-20 shrink-0 truncate text-sm">
          {status}
        </p>
      </div>
      <div className="flex shrink-0 flex-nowrap items-center justify-center gap-2.5 whitespace-nowrap">
        <DeviceSwitch locale={locale} device={device} onChange={onDevice} />
        <span className="text-xs text-muted tabular-nums">
          {numberFormat(locale, { style: 'percent' }).format(Math.round(zoom * 100) / 100)}
        </span>
      </div>
      <div className="ml-auto flex min-w-0 flex-[0_1_auto] flex-wrap items-center justify-end gap-1.5">
        {search}
        {tools}
        {versions}
        <button
          type="button"
          aria-label={t(locale, 'undo')}
          title={`${t(locale, 'undo')} (Ctrl+Z)`}
          disabled={!canUndo}
          onClick={onUndo}
          className={BAR_BUTTON}
        >
          <Icon size={17}>
            <path d="M9 14 4 9l5-5" />
            <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
          </Icon>
        </button>
        <button
          type="button"
          aria-label={t(locale, 'redo')}
          title={`${t(locale, 'redo')} (Ctrl+Y)`}
          disabled={!canRedo}
          onClick={onRedo}
          className={BAR_BUTTON}
        >
          <Icon size={17}>
            <path d="m15 14 5-5-5-5" />
            <path d="M20 9H10a6 6 0 0 0 0 12h3" />
          </Icon>
        </button>
        <button
          type="button"
          onClick={onPreview}
          className="flex h-[39px] items-center gap-[7px] rounded-[11px] border border-line bg-surface px-[13px] text-[13px] font-medium hover:bg-s3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid"
        >
          <Icon>
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
          </Icon>
          {tPhone(locale, previewing ? 'editing' : 'preview')}
        </button>
        {publish}
      </div>
    </header>
  );
}

import { apps, createTranslator, phone, studio, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { Segmented } from '@marea/ui';
import { useMemo, useState, type ReactNode } from 'react';
import type { Section } from '../../../lib/sections.ts';
import type { Free, FreeRef } from '../free/index.ts';
import type { Device } from '../shared/index.ts';
import { MoveBar } from '../move/index.ts';
import { BottomBar, sheetLabel, TopBar, type SheetId } from './phone-bars.tsx';
import { PhoneContext, type MoveMode } from '../move/index.ts';
import { Hints } from './phone-hints.tsx';
import { PreviewFrame } from '../shared/index.ts';
import { Sheet } from './sheet.tsx';
import { Toast } from '../shared/index.ts';
import type { Hints as HintsState } from '../shared/index.ts';
import type { PhoneSheets } from './use-phone-sheets.ts';
import { freeName } from '../free/index.ts';

const t = createTranslator(phone);
const shell = createTranslator(studio);
const tApps = createTranslator(apps);

const PEEKING = new Set<string>(['style', 'settings']);

type Panels = Record<Exclude<SheetId, 'add'> | 'elements' | 'apps' | 'menu', ReactNode> & {
  settings: () => ReactNode;
};

interface ContextInput {
  locale: Locale;
  selected: Section | undefined;
  freeElement: Free | undefined;
  freePicked: FreeRef | null;
  menuSelected: boolean;
}

function selectionName({ locale, selected, freeElement, freePicked, menuSelected }: ContextInput) {
  if (selected && freeElement && freePicked) return freeName(locale, freeElement);
  if (selected) return selected.name;
  return menuSelected ? shell(locale, 'navTitle') : null;
}

export function contextOf(input: ContextInput) {
  const label = selectionName(input);
  return label === null ? null : { label, settingsLabel: t(input.locale, 'settings') };
}

function AddBody({
  locale,
  sheets,
  panels,
}: Readonly<{ locale: Locale; sheets: PhoneSheets; panels: Panels }>) {
  return (
    <div className="grid gap-3">
      <Segmented
        label={shell(locale, 'tabAdd')}
        value={sheets.addView}
        options={[
          { value: 'elements', label: t(locale, 'addElements') },
          { value: 'apps', label: tApps(locale, 'tabLabel') },
        ]}
        onChange={sheets.setAddView}
      />
      {sheets.addView === 'apps' ? panels.apps : panels.elements}
    </div>
  );
}

interface OverlaySheetProps {
  locale: Locale;
  sheets: PhoneSheets;
  panels: Panels;
  settingsLabel: string;
  notice: ReactNode;
  toast: ReactNode;
}

function OverlaySheet({
  locale,
  sheets,
  panels,
  settingsLabel,
  notice,
  toast,
}: Readonly<OverlaySheetProps>) {
  const { overlay, hide } = sheets;
  if (overlay === null || overlay === 'publish') return null;
  const bodies: Record<typeof overlay, ReactNode> = {
    sections: panels.sections,
    add: <AddBody locale={locale} sheets={sheets} panels={panels} />,
    style: panels.style,
    ai: panels.ai,
    menu: panels.menu,
    settings:
      overlay === 'settings' ? (
        <aside data-inspector className="relative mx-0.5 min-w-0">
          {panels.settings()}
        </aside>
      ) : null,
  };
  const titles: Record<typeof overlay, string> = {
    sections: sheetLabel(locale, 'sections'),
    add: sheetLabel(locale, 'add'),
    style: sheetLabel(locale, 'style'),
    ai: sheetLabel(locale, 'ai'),
    menu: t(locale, 'menu'),
    settings: settingsLabel,
  };
  return (
    <Sheet
      locale={locale}
      label={titles[overlay]}
      onClose={hide}
      peek={PEEKING.has(overlay)}
      returnTo={sheets.opener}
      notice={notice}
      toast={toast}
    >
      {bodies[overlay]}
    </Sheet>
  );
}

interface PhoneShellProps {
  locale: Locale;
  name: string;
  site: Site;
  status: string | null;
  alerts: ReactNode;
  announcement: string;
  toast: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  sheets: PhoneSheets;
  canvas: ReactNode;
  panels: Panels;
  context: { label: string; settingsLabel: string } | null;
  move: MoveMode;
  hints: HintsState;
}

export function PhoneShell({
  locale,
  name,
  site,
  status,
  alerts,
  announcement,
  toast,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  sheets,
  canvas,
  panels,
  context,
  move,
  hints,
}: Readonly<PhoneShellProps>) {
  const { overlay, show, hide } = sheets;
  const [previewing, setPreviewing] = useState(false);
  const [device, setDevice] = useState<Device>('phone');
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const editing = useMemo(() => ({ slot, move }), [slot, move]);
  const moving = move.kind !== null;
  const notice = <div className="flex-none [&_button]:min-h-11">{alerts}</div>;
  const toastNode = <Toast message={toast} />;

  return (
    <PhoneContext.Provider value={editing}>
      <div className="flex h-dvh flex-col bg-cv text-ink">
        <div inert={overlay !== null} className="flex min-h-0 flex-1 flex-col">
          <div inert={moving} className="flex-none">
            <TopBar
              locale={locale}
              name={name}
              status={status}
              canUndo={canUndo}
              canRedo={canRedo}
              previewing={previewing}
              onUndo={onUndo}
              onRedo={onRedo}
              onPreview={() => {
                setPreviewing((current) => !current);
              }}
              onMore={() => {
                show('menu');
              }}
            />
          </div>
          {notice}
          {previewing ? (
            <>
              <PreviewFrame locale={locale} site={site} device={device} onDevice={setDevice} />
              <div className="flex-none border-t border-line bg-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewing(false);
                  }}
                  className="min-h-11 w-full rounded-[11px] bg-action px-4 text-sm font-semibold text-on-action focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {t(locale, 'editing')}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="relative flex min-h-0 flex-1 flex-col">
                {canvas}
                {toastNode}
              </div>
              {context && !moving ? (
                <div className="flex max-h-[44dvh] flex-none flex-col overflow-y-auto border-t border-line bg-surface">
                  <div className="flex flex-none items-center gap-2 bg-surface py-1 pr-2 pl-3.5 text-[13px]">
                    <p className="min-w-0 flex-1 truncate font-medium">{context.label}</p>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        show('settings');
                      }}
                      className="min-h-11 flex-none rounded-[11px] border border-line bg-panel px-3.5 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      {context.settingsLabel}
                    </button>
                  </div>
                  <div ref={setSlot} />
                </div>
              ) : null}
              {hints.open && !moving && !context ? (
                <Hints locale={locale} onDone={hints.dismiss} />
              ) : null}
              {moving ? (
                <MoveBar locale={locale} move={move} />
              ) : (
                <BottomBar locale={locale} active={overlay} onOpen={show} />
              )}
            </>
          )}
        </div>
        <OverlaySheet
          locale={locale}
          sheets={sheets}
          panels={panels}
          settingsLabel={context?.settingsLabel ?? ''}
          notice={notice}
          toast={toastNode}
        />
        <Sheet
          locale={locale}
          label={sheetLabel(locale, 'publish')}
          open={overlay === 'publish'}
          onClose={hide}
          returnTo={sheets.opener}
          notice={notice}
          toast={toastNode}
        >
          {panels.publish}
        </Sheet>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
    </PhoneContext.Provider>
  );
}

import { apps, assistant, chrome, createTranslator, studio } from '@marea/i18n';
import type { ReactNode } from 'react';
import { AiMeter } from '../../components/ai-meter.tsx';
import type { useUiTheme } from '../../components/use-ui-theme.ts';
import { PreviewFrame, OptionSearch } from './shared/index.ts';
import { DesktopBar } from './desktop-bar.tsx';
import type { EditorCore } from './editor-core.ts';
import type { EditorPanels } from './editor-panels.tsx';
import { PanelResizer } from './panel-resizer.tsx';
import { PanelTabs } from './panel-tabs.tsx';
import { PublishControls, statusText, VersionsMenu } from './publish/index.ts';
import {
  ADD_ICON,
  APPEARANCE_ICON,
  APPS_ICON,
  ASSISTANT_ICON,
  CANVAS_MIN,
  LEFT_PANEL,
  PAGE_ICON,
  RIGHT_PANEL,
  SITE_ICON,
  Toast,
  ThemeToggle,
  type Device,
} from './shared/index.ts';
import type { DesktopPanels } from './use-desktop-panels.ts';
import type { EditorSession } from './use-editor-session.ts';
import type { PanelNav } from './use-panel-nav.ts';

const t = createTranslator(studio);
const tAssistant = createTranslator(assistant);
const tApps = createTranslator(apps);
const tChrome = createTranslator(chrome);

interface DesktopLayoutProps {
  core: EditorCore;
  session: EditorSession;
  nav: PanelNav;
  desktop: DesktopPanels;
  name: string;
  address: string;
  keyConnected: boolean;
  alerts: ReactNode;
  uiTheme: ReturnType<typeof useUiTheme>;
  device: Device;
  onDevice: (device: Device) => void;
  zoom: number;
  inspecting: boolean;
  panels: EditorPanels;
  canvas: ReactNode;
  inspector: ReactNode;
}

export function DesktopLayout({
  core,
  session,
  nav,
  desktop,
  name,
  address,
  keyConnected,
  alerts,
  uiTheme,
  device,
  onDevice,
  zoom,
  inspecting,
  panels,
  canvas,
  inspector,
}: Readonly<DesktopLayoutProps>): ReactNode {
  const { locale, site } = core;
  const { history, ai, toast, publishState } = session;
  const { left, right, panel, sizes } = desktop;
  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr] bg-cv text-ink">
      <DesktopBar
        locale={locale}
        name={name}
        status={statusText(locale, session.status)}
        device={device}
        onDevice={onDevice}
        zoom={zoom}
        canUndo={history.pastStates.length > 0}
        canRedo={history.futureStates.length > 0}
        onUndo={() => {
          history.undo();
        }}
        onRedo={() => {
          history.redo();
        }}
        previewing={nav.previewing}
        onPreview={nav.togglePreview}
        search={<OptionSearch locale={locale} options={nav.searchOptions} />}
        versions={
          <VersionsMenu
            locale={locale}
            count={history.pastStates.length}
            onBack={(steps) => {
              history.undo(steps);
            }}
          />
        }
        tools={<ThemeToggle locale={locale} theme={uiTheme.theme} onToggle={uiTheme.toggle} />}
        publish={
          <PublishControls
            locale={locale}
            name={name}
            site={site}
            address={address}
            controls={publishState}
            compact
            extra={<AiMeter locale={locale} usage={ai.usage} keyConnected={keyConnected} />}
          />
        }
      />
      {alerts}
      <div className="flex min-h-0">
        {nav.previewing ? (
          <PreviewFrame locale={locale} site={site} device={device} />
        ) : (
          <>
            <PanelTabs
              label={t(locale, 'panels')}
              closeLabel={t(locale, 'closePanel')}
              selected={nav.tab}
              onSelect={nav.selectTab}
              open={panel.open}
              onOpenChange={panel.setOpen}
              style={sizes.left}
              tabs={[
                {
                  id: 'page',
                  label: t(locale, 'tabPage'),
                  hint: t(locale, 'tabPageHint'),
                  icon: PAGE_ICON,
                  content: panels.page,
                },
                {
                  id: 'add',
                  label: t(locale, 'tabAdd'),
                  hint: t(locale, 'tabAddHint'),
                  icon: ADD_ICON,
                  content: panels.add,
                },
                {
                  id: 'apps',
                  label: tApps(locale, 'tabLabel'),
                  hint: tApps(locale, 'tabHint'),
                  icon: APPS_ICON,
                  content: panels.apps,
                },
                {
                  id: 'appearance',
                  label: t(locale, 'tabAppearance'),
                  hint: t(locale, 'tabAppearanceHint'),
                  icon: APPEARANCE_ICON,
                  content: panels.appearance,
                },
                {
                  id: 'site',
                  label: tChrome(locale, 'tabSite'),
                  hint: tChrome(locale, 'tabSiteHint'),
                  icon: SITE_ICON,
                  content: panels.site,
                },
                {
                  id: 'assistant',
                  label: tAssistant(locale, 'tabLabel'),
                  hint: tAssistant(locale, 'tabHint'),
                  icon: ASSISTANT_ICON,
                  content: panels.assistant,
                  end: true,
                },
              ]}
            />
            {panel.open ? (
              <PanelResizer
                label={t(locale, 'panelWidth')}
                range={LEFT_PANEL}
                width={left.width}
                side="left"
                onResize={left.setWidth}
                onReset={left.reset}
              />
            ) : null}
            <div
              style={{ minWidth: CANVAS_MIN }}
              className="relative flex flex-[999_1_560px] flex-col"
            >
              {panel.open ? null : (
                <span className="absolute top-4 left-4 z-[12] rounded-[9px] bg-surface/94 px-2.5 py-1.5 text-xs text-muted">
                  {t(locale, 'pickTool')}
                </span>
              )}
              {canvas}
              <Toast message={toast.message} />
            </div>
            {inspecting ? (
              <>
                <PanelResizer
                  label={t(locale, 'inspectorWidth')}
                  range={RIGHT_PANEL}
                  width={right.width}
                  side="right"
                  onResize={right.setWidth}
                  onReset={right.reset}
                />
                <aside
                  data-inspector
                  data-editor-chrome
                  style={sizes.right}
                  className="relative min-h-0 overflow-x-hidden overflow-y-auto border-l border-line bg-panel p-4"
                >
                  {inspector}
                </aside>
              </>
            ) : null}
          </>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {session.announcement}
      </p>
    </div>
  );
}

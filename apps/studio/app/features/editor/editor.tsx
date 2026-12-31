import { ImageSources, preloadEveryPart } from '@marea/blocks';
import { useEffect, useState } from 'react';
import { useUiTheme } from '../../components/use-ui-theme.ts';
import { appHintOf } from './hinted-apps.ts';
import { DesktopLayout } from './desktop-layout.tsx';
import type { EditorProps } from './editor-core.ts';
import { EditorCanvas } from './editor-canvas.tsx';
import { buildPanels } from './editor-panels.tsx';
import { InspectorSwitch } from './inspector-switch.tsx';
import { NAV_ID } from './nav/index.ts';
import { placingOf, useMoveMode, type PartRef } from './move/index.ts';
import { contextOf, usePhoneSheets } from './phone/index.ts';
import { PhoneLayout } from './lazy-panels.tsx';
import { StatusAlerts } from './publish/index.ts';
import { frameWidthOf, useHints, useOpenGroups, useViewport, type Device } from './shared/index.ts';
import { ownCatalog } from './own-catalog.ts';
import { useDesktopPanels } from './use-desktop-panels.ts';
import { useEditorSession } from './use-editor-session.ts';
import { useFreeView } from './use-free-view.ts';
import { usePanelNav } from './use-panel-nav.ts';
import { useSectionActions } from './use-section-actions.ts';
import { useSettingsView } from './use-settings-view.ts';

export type { EditorProps } from './editor-core.ts';

export function Editor(props: Readonly<EditorProps>) {
  useEffect(() => {
    void preloadEveryPart();
  }, []);
  const session = useEditorSession(props);
  const { core, store, history, translating } = session;
  const { locale, site, selectedId, frame } = core;
  const selected = site.sections.find((section) => section.id === selectedId);
  const menuSelected = selectedId === NAV_ID;
  const inspecting = Boolean(selected) || menuSelected;
  const desktop = useDesktopPanels(inspecting);
  const groups = useOpenGroups();
  const uiTheme = useUiTheme(props.uiTheme);
  const [device, setDevice] = useState<Device>('desktop');
  const { width: viewport, compact } = useViewport();
  const phoneSheets = usePhoneSheets(compact, inspecting, translating.previewing !== null);
  const moveMode = useMoveMode({ store, locale, announce: core.announce, compact });
  const hints = useHints(compact);
  const drawnWidth = frameWidthOf(compact, device, viewport);
  const [zoom, setZoom] = useState(1);
  const [picked, setPicked] = useState<PartRef | null>(null);
  const placing = placingOf(selected, picked, frame, drawnWidth);
  const settings = useSettingsView(selectedId, phoneSheets.openSettings);
  const freeView = useFreeView({
    core,
    store,
    unpickPart: () => {
      setPicked(null);
    },
    openSettings: phoneSheets.openSettings,
  });
  const nav = usePanelNav({
    core,
    initial: session.initial,
    published: session.publishState.state === 'published',
    setPanelOpen: desktop.panel.setOpen,
    phoneSheets,
  });
  const { actions, openStyle } = useSectionActions({
    core,
    store,
    history,
    idle: moveMode.kind === null,
    openTab: settings.openTab,
  });
  const catalog = ownCatalog(core, session.ai, props.aiKeyConnected);
  const panels = buildPanels({
    core,
    session,
    nav,
    catalog,
    groups,
    freeView,
    phoneSheets,
    actions,
    openStyle,
    compact,
    keyConnected: props.aiKeyConnected,
  });
  const alerts = (
    <StatusAlerts
      locale={locale}
      status={session.status}
      full={session.full}
      languageFailed={session.messages.failed}
    />
  );
  const canvas = (
    <EditorCanvas
      core={core}
      previewing={translating.previewing}
      onBack={translating.back}
      device={device}
      viewport={viewport}
      compact={compact}
      onZoom={setZoom}
      settings={settings}
      picked={picked}
      onPicked={setPicked}
      free={freeView.free}
    />
  );
  const inspector = () => (
    <InspectorSwitch
      core={core}
      selected={selected}
      freeView={freeView}
      settings={settings}
      catalog={catalog}
      appHintOf={(section) => appHintOf(site, section, nav.hintOpen)}
      placing={placing}
      width={drawnWidth}
    />
  );

  return (
    <ImageSources root={props.imageRoot} origin={props.imageOrigin}>
      {compact ? (
        <PhoneLayout
          locale={locale}
          core={core}
          session={session}
          name={props.name}
          address={props.address}
          keyConnected={props.aiKeyConnected}
          alerts={alerts}
          sheets={phoneSheets}
          move={moveMode}
          hints={hints}
          uiTheme={uiTheme}
          canvas={canvas}
          context={contextOf({
            locale,
            selected,
            freeElement: freeView.element,
            freePicked: freeView.picked,
            menuSelected,
          })}
          panels={panels}
          settings={inspector}
        />
      ) : (
        <DesktopLayout
          core={core}
          session={session}
          nav={nav}
          desktop={desktop}
          name={props.name}
          address={props.address}
          keyConnected={props.aiKeyConnected}
          alerts={alerts}
          uiTheme={uiTheme}
          device={device}
          onDevice={setDevice}
          zoom={zoom}
          inspecting={inspecting}
          panels={panels}
          canvas={canvas}
          inspector={inspector()}
        />
      )}
    </ImageSources>
  );
}

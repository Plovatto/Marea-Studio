import { glassOverflow, ImageRoot } from '@marea/blocks';
import {
  apps,
  assistant,
  contact as contactCatalog,
  createTranslator,
  location as locationCatalog,
  newsletter as newsletterCatalog,
  booking as bookingCatalog,
  studio,
  type Locale,
} from '@marea/i18n';
import {
  hostsSection,
  roomForMare,
  type AnimationPart,
  type AppId,
  type Site,
} from '@marea/schema';
import { Button } from '@marea/ui';
import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useStore } from 'zustand';
import { numberFormat } from '../../lib/number-format.ts';
import { purposeOf, setPurpose } from '../../lib/purpose.ts';
import { createSection, newSectionId, type Section } from '../../lib/sections.ts';
import type { UiTheme } from '../../lib/ui-theme.ts';
import { AiMeter, type AiUsage } from './ai-meter.tsx';
import type { Assist } from './assist.ts';
import { AssistantPanel } from './assistant-panel.tsx';
import { useAssistant } from './use-assistant.ts';
import { AppearancePanel } from './appearance-panel.tsx';
import { EditorApps } from './editor-apps.tsx';
import type { Send } from './autosave.ts';
import { Canvas } from './canvas.tsx';
import { FreeCatalog } from './free-catalog.tsx';
import { FreePanel, type FreeTab } from './free-panel.tsx';
import type { UploadImage } from './image-upload.ts';
import { Inspector } from './inspector.tsx';
import { NavPanel } from './nav-panel.tsx';
import { NAV_ID } from './nav-selection.ts';
import {
  addSection,
  moveSection,
  removeCustomStyle,
  removeSection,
  renameSection,
  setFonts,
  setTheme,
  toggleHidden,
} from './ops.ts';
import {
  CANVAS_MIN,
  frameWidthOf,
  LEFT_PANEL,
  previewWidthOf,
  panelStyles,
  RIGHT_PANEL,
  type Device,
} from './layout-prefs.ts';
import type { AppHintView } from './app-hint.tsx';
import { PanelResizer } from './panel-resizer.tsx';
import { PanelTabs } from './panel-tabs.tsx';
import type { PartRef } from './part-edit.ts';
import { placingOf } from './part-position.tsx';
import { PurposePanel } from './purpose-panel.tsx';
import { PublishControls } from './publish-controls.tsx';
import type { DeleteSite, Publication, Publish, Unpublish } from './publish.ts';
import { applyReadyStyle } from './ready-styles.ts';
import { SectionList, type SectionActions } from './section-list.tsx';
import { createEditorStore } from './store.ts';
import type { OwnCatalog } from './style-catalog.tsx';
import { Toast, useToast } from './toast.tsx';
import { TranslationPreview } from './translation-preview.tsx';
import { useAutosave } from './use-autosave.ts';
import { usePublishState } from './use-publish-state.ts';
import { useTranslation } from './use-translation.ts';
import { freeName, INSPECTOR_TAB, useFreeActions } from './use-free-actions.ts';
import { useStableHandlers } from './use-latest.ts';
import { useUiTheme } from '../../components/use-ui-theme.ts';
import { useOpenGroups, usePanelOpen, usePanelWidth } from './use-layout.ts';
import { useShortcuts } from './use-shortcuts.ts';
import { useViewport } from './use-compact.ts';
import { useHints } from './use-hints.ts';
import { useMoveMode } from './use-move-mode.ts';
import { usePhoneSheets } from './use-phone-sheets.ts';
import { PhoneMenu } from './phone-menu.tsx';
import { contextOf, PhoneShell } from './phone-shell.tsx';
import { StatusAlerts, statusText } from './status-alerts.tsx';
import {
  ADD_ICON,
  APPEARANCE_ICON,
  APPS_ICON,
  ASSISTANT_ICON,
  DeviceSwitch,
  PAGE_ICON,
  ThemeToggle,
} from './view-controls.tsx';

const t = createTranslator(studio);
const tAssistant = createTranslator(assistant);
const tApps = createTranslator(apps);

interface SectionView {
  sectionId: string;
  tab: string;
  part?: AnimationPart | undefined;
}

const HINTED_APPS = {
  map: { app: 'location', texts: createTranslator(locationCatalog) },
  contact: { app: 'contact_form', texts: createTranslator(contactCatalog) },
  newsletter: { app: 'mailing_list', texts: createTranslator(newsletterCatalog) },
  booking: { app: 'booking', texts: createTranslator(bookingCatalog) },
} as const;

const hintedOf = (type: Section['type']) =>
  Object.entries(HINTED_APPS).find(([hinted]) => hinted === type)?.[1];

const keptTab = (current: SectionView, tab: string) =>
  current.tab === 'animation' ? 'animation' : tab;

const viewOf = (
  current: SectionView,
  sectionId: string,
  tab: string,
  part: AnimationPart | undefined,
): SectionView => ({
  sectionId,
  tab,
  part: part ?? (current.sectionId === sectionId ? current.part : undefined),
});

export interface EditorProps {
  locale: Locale;
  name: string;
  site: Site;
  rev: number;
  send: Send;
  address: string;
  publication: Publication;
  aiUsage: AiUsage;
  aiKeyConnected: boolean;
  siteId: string;
  assist: Assist;
  publish: Publish;
  uiTheme: UiTheme | null;
  unpublish: Unpublish;
  deleteSite: DeleteSite;
  onDeleted: () => void;
  upload: UploadImage;
  imageRoot: string;
}

export function Editor(props: Readonly<EditorProps>) {
  const {
    locale,
    name,
    site: initial,
    rev,
    send,
    address,
    publication,
    aiUsage,
    aiKeyConnected,
    siteId,
    assist,
    publish,
    unpublish,
    deleteSite,
    onDeleted,
    upload,
    imageRoot,
  } = props;
  const [store] = useState(() => createEditorStore(initial));
  const { site, selectedId, full, change, endEdit, cancelEdit, select } = useStore(store);
  const selected = site.sections.find((section) => section.id === selectedId);
  const menuSelected = selectedId === NAV_ID;
  const history = useStore(store.temporal);
  const { status, settle, hold, adopt } = useAutosave(store, rev, send);
  const translating = useTranslation({ store, site, change, adopt });
  const publishState = usePublishState({
    site,
    publication,
    publish,
    unpublish,
    deleteSite,
    onDeleted,
    settle,
    latest: () => store.getState().site,
    hold,
    onPublished: translating.onPublished,
    onBusy: translating.onBusy,
    runRef: translating.runRef,
  });
  const [announcement, setAnnouncement] = useState('');
  const [tab, setTab] = useState('page');
  const [openApp, setOpenApp] = useState<AppId | null>(null);
  const ai = useAssistant({
    store,
    locale,
    siteId,
    usage: aiUsage,
    send: assist,
    settle,
    announce: setAnnouncement,
  });
  const left = usePanelWidth(LEFT_PANEL);
  const right = usePanelWidth(RIGHT_PANEL);
  const panel = usePanelOpen();
  const inspecting = Boolean(selected) || menuSelected;
  const sizes = panelStyles(
    { width: left.width, range: LEFT_PANEL },
    { width: right.width, range: RIGHT_PANEL },
    { left: panel.open, right: inspecting },
  );
  const groups = useOpenGroups();
  const uiTheme = useUiTheme(props.uiTheme);
  const [device, setDevice] = useState<Device>('desktop');
  const { width: viewport, compact } = useViewport();
  const phoneSheets = usePhoneSheets(compact, inspecting, translating.previewing !== null);
  const moveMode = useMoveMode({ store, locale, announce: setAnnouncement, compact });
  const hints = useHints(compact);
  const drawnWidth = frameWidthOf(compact, device, viewport);
  const [zoom, setZoom] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<PartRef | null>(null);
  const placing = placingOf(selected, picked, frame, drawnWidth);
  const [tabFor, setTabFor] = useState<SectionView>({ sectionId: '', tab: 'texts' });
  const toast = useToast();
  const catalog: OwnCatalog = {
    ai,
    keyConnected: aiKeyConnected,
    onRemove: (kind, id) => {
      change((current) => removeCustomStyle(current, kind, id));
      const removed = tAssistant(locale, 'removedOwn');
      toast.flash(removed);
      setAnnouncement(removed);
    },
  };
  const sectionTab = tabFor.sectionId === selectedId ? tabFor.tab : 'texts';
  const motionPart = tabFor.sectionId === selectedId ? tabFor.part : undefined;
  const showTab = (sectionId: string, tab: string, part?: AnimationPart) => {
    setTabFor((current) => viewOf(current, sectionId, tab, part));
  };
  const openTab = (sectionId: string, nextTab: string, part?: AnimationPart) => {
    showTab(sectionId, nextTab, part);
    phoneSheets.openSettings();
  };
  const freeActions = useFreeActions({
    locale,
    site,
    selectedId,
    change,
    select,
    announce: setAnnouncement,
    flash: toast.flash,
    frame,
    unpickPart: () => {
      setPicked(null);
    },
    upload,
    latest: () => store.getState(),
  });
  const { element: freeElement, picked: freePicked } = freeActions;
  const freeKey = freePicked ? `${freePicked.sectionId}.${freePicked.id}` : '';
  const [freeTabFor, setFreeTabFor] = useState<{ key: string; tab: FreeTab }>({
    key: '',
    tab: 'element',
  });
  const freeTab = freeTabFor.key === freeKey ? freeTabFor.tab : 'element';
  const showFreeTab = (next: FreeTab) => {
    flushSync(() => {
      setFreeTabFor({ key: freeKey, tab: next });
    });
  };
  const free = {
    ...freeActions,
    onStyle: () => {
      showFreeTab('element');
      document.querySelector<HTMLElement>(INSPECTOR_TAB)?.focus();
      phoneSheets.openSettings();
    },
    onAnimate: () => {
      showFreeTab('animation');
      phoneSheets.openSettings();
    },
  };

  const move = (id: string, to: number) => {
    change((current) => moveSection(current, id, to));
    const { sections } = store.getState().site;
    const position = sections.findIndex((section) => section.id === id);
    const section = sections[position];
    if (!section) return;
    setAnnouncement(
      t(locale, 'sectionMoved', {
        name: section.name,
        position: position + 1,
        total: sections.length,
      }),
    );
  };

  const actions = useStableHandlers<SectionActions>({
    move,
    select,
    add: (type) => {
      const section = createSection(type, newSectionId(), site.i18n.main);
      change((current) => addSection(current, section, selectedId));
      select(section.id);
    },
    rename: (id, value) => {
      change((current) => renameSection(current, id, value));
    },
    toggle: (id) => {
      change((current) => toggleHidden(current, id));
    },
    remove: (id) => {
      change((current) => removeSection(current, id));
      if (id === selectedId) select(null);
    },
  });

  useShortcuts({
    undo: () => {
      if (moveMode.kind === null) history.undo();
    },
    redo: () => {
      if (moveMode.kind === null) history.redo();
    },
    move: (delta) => {
      const index = site.sections.findIndex((section) => section.id === selectedId);
      if (selectedId && index !== -1) move(selectedId, index + delta);
    },
    deselect: () => {
      select(null);
    },
  });

  const appHintOf = (section: Section): AppHintView | undefined => {
    const hinted = hintedOf(section.type);
    if (!hinted) return undefined;
    const { app, texts } = hinted;
    if (hostsSection(site.apps, app, section.id)) return undefined;
    return {
      texts,
      onOpen: () => {
        setOpenApp(app);
        phoneSheets.openApps(() => {
          setTab('apps');
          panel.setOpen(true);
        });
      },
    };
  };

  const onZoom = useCallback((value: number) => {
    setZoom(value);
  }, []);
  const inspectorPanel = () => {
    if (selected && freeElement && freePicked) {
      return (
        <FreePanel
          key={freeKey}
          locale={locale}
          site={site}
          section={selected}
          element={freeElement}
          name={freeName(locale, freeElement)}
          frame={frame}
          width={drawnWidth}
          change={change}
          onDone={endEdit}
          onClose={() => {
            select(null);
          }}
          announce={setAnnouncement}
          upload={upload}
          onDuplicate={() => {
            free.duplicate(freePicked);
          }}
          onRemove={() => {
            free.remove(freePicked);
          }}
          onLayer={(layerMove) => {
            free.layer(freePicked, layerMove);
          }}
          tab={freeTab}
          onTab={showFreeTab}
          flash={toast.flash}
        />
      );
    }
    if (selected) {
      return (
        <Inspector
          key={selected.id}
          locale={locale}
          language={site.i18n.main}
          theme={site.theme}
          section={selected}
          tab={sectionTab}
          onTab={(tab) => {
            showTab(selected.id, tab);
          }}
          part={motionPart}
          onPart={(part) => {
            showTab(selected.id, 'animation', part);
          }}
          change={change}
          mareFull={!roomForMare(site, selected.id)}
          ownBackgrounds={site.customStyles.backgrounds}
          catalog={catalog}
          onDone={endEdit}
          onClose={() => {
            select(null);
          }}
          appHint={appHintOf(selected)}
          approved={
            selected.type === 'testimonials' &&
            hostsSection(site.apps, 'testimonial_requests', selected.id)
              ? { siteId, language: site.i18n.main }
              : undefined
          }
          announce={setAnnouncement}
          flash={toast.flash}
          upload={upload}
          placing={placing}
          glassFull={glassOverflow(site.sections.filter((section) => !section.hidden))}
        />
      );
    }
    return (
      <NavPanel
        locale={locale}
        site={site}
        change={change}
        onDone={endEdit}
        announce={setAnnouncement}
        upload={upload}
        onClose={() => {
          select(null);
          document.querySelector<HTMLElement>('[data-nav-row]')?.focus();
        }}
      />
    );
  };

  const label = statusText(locale, status);

  const panels = {
    page: (
      <SectionList
        locale={locale}
        sections={site.sections}
        selectedId={selectedId}
        actions={actions}
      />
    ),
    add: (
      <FreeCatalog
        locale={locale}
        onAdd={(kind) => {
          phoneSheets.afterAdd(free.add(kind));
        }}
      />
    ),
    appearance: (
      <div className="flex flex-col gap-2.5">
        <PurposePanel
          locale={locale}
          purpose={purposeOf(site)}
          open={groups.groups.purpose}
          onToggle={() => {
            groups.toggle('purpose');
          }}
          onChange={(purpose) => {
            change((current) => setPurpose(current, purpose));
          }}
        />
        <AppearancePanel
          locale={locale}
          theme={site.theme}
          customStyles={site.customStyles}
          catalog={catalog}
          i18n={site.i18n}
          groups={groups.groups}
          onToggleGroup={groups.toggle}
          onChange={(key, value, editing) => {
            change((current) => setTheme(current, key, value), editing);
          }}
          onFonts={(heading, body, weight) => {
            change((current) => setFonts(current, heading, body, weight));
          }}
          onReadyStyle={(id) => {
            change((current) => applyReadyStyle(current, id));
          }}
          onDone={endEdit}
        />
      </div>
    ),
    apps: (
      <EditorApps
        locale={locale}
        site={site}
        siteId={siteId}
        published={publishState.state === 'published'}
        open={openApp}
        onOpenChange={setOpenApp}
        change={change}
        endEdit={endEdit}
        translation={translating.state}
      />
    ),
    assistant: (
      <AssistantPanel
        locale={locale}
        siteId={siteId}
        site={site}
        keyConnected={aiKeyConnected}
        assistant={ai}
      />
    ),
  };

  const publishControls = (
    <PublishControls
      locale={locale}
      name={name}
      site={site}
      address={address}
      controls={publishState}
    />
  );

  const canvasNode = translating.previewing ? (
    <TranslationPreview
      locale={locale}
      site={site}
      language={translating.previewing}
      width={previewWidthOf(compact, device, viewport)}
      onBack={translating.back}
    />
  ) : (
    <Canvas
      locale={locale}
      site={site}
      selectedId={selectedId}
      onSelect={select}
      device={device}
      onZoom={onZoom}
      change={change}
      endEdit={endEdit}
      cancelEdit={cancelEdit}
      announce={setAnnouncement}
      flash={toast.flash}
      onTab={openTab}
      onPick={(sectionId, tab, part) => {
        setTabFor((current) => viewOf(current, sectionId, keptTab(current, tab), part));
      }}
      frame={frame}
      picked={picked}
      onPicked={setPicked}
      free={free}
      compact={compact}
    />
  );

  if (compact) {
    return (
      <ImageRoot value={imageRoot}>
        <PhoneShell
          locale={locale}
          name={name}
          site={site}
          status={label}
          alerts={<StatusAlerts locale={locale} status={status} full={full} />}
          announcement={announcement}
          toast={toast.message}
          canUndo={history.pastStates.length > 0 && moveMode.kind === null}
          canRedo={history.futureStates.length > 0 && moveMode.kind === null}
          onUndo={() => {
            history.undo();
          }}
          onRedo={() => {
            history.redo();
          }}
          sheets={phoneSheets}
          move={moveMode}
          hints={hints}
          canvas={canvasNode}
          context={contextOf({ locale, selected, freeElement, freePicked, menuSelected })}
          panels={{
            sections: panels.page,
            elements: panels.add,
            apps: panels.apps,
            style: panels.appearance,
            ai: panels.assistant,
            publish: publishControls,
            menu: (
              <PhoneMenu
                locale={locale}
                usage={ai.usage}
                keyConnected={aiKeyConnected}
                theme={uiTheme.theme}
                onToggle={uiTheme.toggle}
                onHelp={() => {
                  phoneSheets.hide();
                  select(null);
                  hints.show();
                }}
              />
            ),
            settings: inspectorPanel,
          }}
        />
      </ImageRoot>
    );
  }

  return (
    <ImageRoot value={imageRoot}>
      <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr] bg-cv text-ink">
        <header className="flex min-h-[61px] flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-line bg-surface px-3.5 py-[9px]">
          <div className="flex min-w-[14rem] flex-[1_1_16rem] items-center gap-2.5">
            <a href="/" className="shrink-0 whitespace-nowrap underline">
              {t(locale, 'backToSites')}
            </a>
            <span aria-hidden="true" className="h-[22px] w-px bg-line" />
            <h1 title={name} className="min-w-12 flex-1 truncate text-[13.5px] font-medium">
              {name}
            </h1>
            <p role="status" title={label ?? undefined} className="w-28 shrink-0 truncate text-sm">
              {label}
            </p>
          </div>
          <div className="flex shrink-0 flex-nowrap items-center justify-center gap-2.5 whitespace-nowrap">
            <DeviceSwitch locale={locale} device={device} onChange={setDevice} />
            <span className="text-xs text-muted tabular-nums">
              {numberFormat(locale, { style: 'percent' }).format(Math.round(zoom * 100) / 100)}
            </span>
          </div>
          <div className="flex min-w-0 flex-[0_1_auto] flex-wrap items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={history.pastStates.length === 0}
              onClick={() => {
                history.undo();
              }}
            >
              {t(locale, 'undo')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={history.futureStates.length === 0}
              onClick={() => {
                history.redo();
              }}
            >
              {t(locale, 'redo')}
            </Button>
            <AiMeter locale={locale} usage={ai.usage} keyConnected={aiKeyConnected} />
            <ThemeToggle locale={locale} theme={uiTheme.theme} onToggle={uiTheme.toggle} />
            {publishControls}
          </div>
        </header>
        <StatusAlerts locale={locale} status={status} full={full} />
        <div className="flex min-h-0">
          <PanelTabs
            label={t(locale, 'panels')}
            closeLabel={t(locale, 'closePanel')}
            selected={tab}
            onSelect={(id) => {
              if (id !== tab) setOpenApp(null);
              setTab(id);
            }}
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
                id: 'appearance',
                label: t(locale, 'tabAppearance'),
                hint: t(locale, 'tabAppearanceHint'),
                icon: APPEARANCE_ICON,
                content: panels.appearance,
              },
              {
                id: 'apps',
                label: tApps(locale, 'tabLabel'),
                hint: tApps(locale, 'tabHint'),
                icon: APPS_ICON,
                content: panels.apps,
              },
              {
                id: 'assistant',
                label: tAssistant(locale, 'tabLabel'),
                hint: tAssistant(locale, 'tabHint'),
                icon: ASSISTANT_ICON,
                content: panels.assistant,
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
            {canvasNode}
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
                style={sizes.right}
                className="relative min-h-0 overflow-x-hidden overflow-y-auto border-l border-line bg-panel p-4"
              >
                {inspectorPanel()}
              </aside>
            </>
          ) : null}
        </div>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
    </ImageRoot>
  );
}

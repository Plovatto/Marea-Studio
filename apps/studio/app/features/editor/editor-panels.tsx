import { purposeOf, setPurpose } from '../../lib/purpose.ts';
import { applyReadyStyle, PurposePanel, type OwnCatalog } from './appearance/index.ts';
import type { EditorCore } from './editor-core.ts';
import { FreeCatalog } from './free/index.ts';
import { GuidePanel } from './guide-panel.tsx';
import {
  AppearancePanel,
  AssistantPanel,
  EditorApps,
  SeoPanel,
  SitePanel,
} from './lazy-panels.tsx';
import type { PhoneSheets } from './phone/index.ts';
import { SectionList, type SectionActions } from './section-list.tsx';
import { setFonts, setTheme, type useOpenGroups } from './shared/index.ts';
import type { PanelNav } from './use-panel-nav.ts';
import type { EditorSession } from './use-editor-session.ts';
import type { FreeView } from './use-free-view.ts';

interface PanelsOptions {
  core: EditorCore;
  session: EditorSession;
  nav: PanelNav;
  catalog: OwnCatalog;
  groups: ReturnType<typeof useOpenGroups>;
  freeView: FreeView;
  phoneSheets: PhoneSheets;
  actions: SectionActions;
  openStyle: (() => void) | undefined;
  compact: boolean;
  keyConnected: boolean;
}

export function buildPanels({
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
  keyConnected,
}: Readonly<PanelsOptions>) {
  const { locale, site, siteId, selectedId, change, endEdit, announce, upload } = core;
  const { publishState, translating, ai } = session;
  return {
    page: (
      <div className="grid content-start gap-2.5">
        {compact ? null : <GuidePanel locale={locale} steps={nav.guideSteps} />}
        <SectionList
          locale={locale}
          sections={site.sections}
          selectedId={selectedId}
          actions={actions}
        />
      </div>
    ),
    site: (
      <div className="grid content-start gap-2.5">
        <SeoPanel
          locale={locale}
          site={site}
          change={change}
          onDone={endEdit}
          announce={announce}
          upload={upload}
        />
        <SitePanel locale={locale} site={site} onOpen={nav.showApp} />
      </div>
    ),
    add: (
      <FreeCatalog
        locale={locale}
        onAdd={(kind) => {
          phoneSheets.afterAdd(freeView.free.add(kind));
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
          onStyle={openStyle}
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
        open={nav.openApp}
        onOpenChange={nav.setOpenApp}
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
        keyConnected={keyConnected}
        assistant={ai}
      />
    ),
  };
}

export type EditorPanels = ReturnType<typeof buildPanels>;

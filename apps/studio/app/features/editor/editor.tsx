import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useState } from 'react';
import { useStore } from 'zustand';
import { createSection } from '../../lib/sections.ts';
import { AppearancePanel } from './appearance-panel.tsx';
import type { Send } from './autosave.ts';
import { Inspector } from './inspector.tsx';
import {
  addSection,
  moveSection,
  newSectionId,
  removeSection,
  renameSection,
  setTheme,
  toggleHidden,
} from './ops.ts';
import { panelColumns } from './layout-prefs.ts';
import { PanelResizer } from './panel-resizer.tsx';
import { PanelTabs } from './panel-tabs.tsx';
import { Preview } from './preview.tsx';
import { PublishControls } from './publish-controls.tsx';
import type { Publication, Publish } from './publish.ts';
import { applyReadyStyle } from './ready-styles.ts';
import { SectionList, type SectionActions } from './section-list.tsx';
import { createEditorStore } from './store.ts';
import { ThemeSwitch } from './theme-switch.tsx';
import { useAutosave } from './use-autosave.ts';
import { useEditorTheme, usePanelLayout } from './use-layout.ts';
import { useShortcuts } from './use-shortcuts.ts';

const t = createTranslator(studio);

const STATUS_KEYS = {
  saved: 'saved',
  unsaved: 'unsaved',
  saving: 'saving',
  offline: 'offline',
  failed: 'saveFailed',
  signedOut: 'signedOutNotice',
} as const;

export interface EditorProps {
  locale: Locale;
  name: string;
  site: Site;
  rev: number;
  send: Send;
  address: string;
  publication: Publication;
  publish: Publish;
}

export function Editor(props: Readonly<EditorProps>) {
  const { locale, name, site: initial, rev, send, address, publication, publish } = props;
  const [store] = useState(() => createEditorStore(initial));
  const { site, selectedId, full, change, endEdit, select } = useStore(store);
  const selected = site.sections.find((section) => section.id === selectedId);
  const history = useStore(store.temporal);
  const { status, settle } = useAutosave(store, rev, send);
  const [announcement, setAnnouncement] = useState('');
  const [tab, setTab] = useState('page');
  const layout = usePanelLayout();
  const editorTheme = useEditorTheme();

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

  const actions: SectionActions = {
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
  };

  useShortcuts({
    undo: () => {
      history.undo();
    },
    redo: () => {
      history.redo();
    },
    move: (delta) => {
      const index = site.sections.findIndex((section) => section.id === selectedId);
      if (selectedId && index !== -1) move(selectedId, index + delta);
    },
    deselect: () => {
      select(null);
    },
  });

  return (
    <>
      <p className="p-8 lg:hidden">{t(locale, 'openOnComputer')}</p>
      <div className="hidden h-dvh grid-rows-[auto_1fr] lg:grid">
        <header className="flex items-center gap-3 border-b border-line px-4 py-2">
          <a href="/" className="underline">
            {t(locale, 'backToSites')}
          </a>
          <h1 className="min-w-0 flex-1 truncate font-semibold">{name}</h1>
          <p role="status" className="text-sm">
            {status === 'conflict' ? null : t(locale, STATUS_KEYS[status])}
          </p>
          <Button
            size="sm"
            variant="secondary"
            aria-expanded={!layout.collapsed}
            aria-controls="left-panel"
            onClick={layout.toggle}
          >
            {t(locale, layout.collapsed ? 'expandPanel' : 'collapsePanel')}
          </Button>
          <ThemeSwitch locale={locale} theme={editorTheme.theme} onChange={editorTheme.setTheme} />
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
          <PublishControls
            locale={locale}
            site={site}
            address={address}
            publication={publication}
            publish={publish}
            settle={settle}
            latest={() => store.getState().site}
          />
        </header>
        <div
          className="grid min-h-0"
          style={{
            gridTemplateColumns: panelColumns(
              layout.collapsed,
              layout.width,
              selected !== undefined,
            ),
          }}
        >
          <div className="relative min-h-0">
            <aside
              id="left-panel"
              hidden={layout.collapsed}
              className="h-full min-h-0 overflow-auto border-r border-line p-4"
            >
              {status === 'conflict' || status === 'failed' || status === 'signedOut' ? (
                <div role="alert" className="mb-4 grid gap-2 rounded-lg border-2 border-ink p-3">
                  <p className="text-sm">
                    {status === 'conflict'
                      ? translateError(locale, 'draft.conflict')
                      : t(locale, STATUS_KEYS[status])}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => {
                      window.location.reload();
                    }}
                  >
                    {t(locale, 'reload')}
                  </Button>
                </div>
              ) : null}
              {full ? (
                <p role="alert" className="mb-4 rounded-lg border-2 border-ink p-3 text-sm">
                  {t(locale, 'siteFull')}
                </p>
              ) : null}
              <PanelTabs
                label={t(locale, 'panels')}
                selected={tab}
                onSelect={setTab}
                tabs={[
                  {
                    id: 'page',
                    label: t(locale, 'tabPage'),
                    content: (
                      <SectionList
                        locale={locale}
                        sections={site.sections}
                        selectedId={selectedId}
                        actions={actions}
                      />
                    ),
                  },
                  {
                    id: 'appearance',
                    label: t(locale, 'tabAppearance'),
                    content: (
                      <AppearancePanel
                        locale={locale}
                        theme={site.theme}
                        i18n={site.i18n}
                        onChange={(key, value, editing) => {
                          change((current) => setTheme(current, key, value), editing);
                        }}
                        onReadyStyle={(id) => {
                          change((current) => applyReadyStyle(current, id));
                        }}
                        onDone={endEdit}
                      />
                    ),
                  },
                ]}
              />
            </aside>
            {layout.collapsed ? null : (
              <PanelResizer
                label={t(locale, 'panelWidth')}
                width={layout.width}
                onResize={layout.setWidth}
              />
            )}
          </div>
          <Preview locale={locale} site={site} selectedId={selectedId} onSelect={select} />
          {selected ? (
            <aside className="min-h-0 overflow-auto border-l border-line p-4">
              <Inspector
                key={selected.id}
                locale={locale}
                language={site.i18n.main}
                section={selected}
                change={change}
                onDone={endEdit}
                announce={setAnnouncement}
              />
            </aside>
          ) : null}
        </div>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
    </>
  );
}

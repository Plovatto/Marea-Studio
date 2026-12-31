import { glassOverflow } from '@marea/blocks';
import { hostsSection, roomForMare } from '@marea/schema';
import type { ReactNode } from 'react';
import type { Section } from '../../lib/sections.ts';
import type { OwnCatalog } from './appearance/index.ts';
import type { AppHintView } from './apps/app-hint.tsx';
import type { EditorCore } from './editor-core.ts';
import { visibleAbove } from './element-style/index.ts';
import { freeName } from './free/index.ts';
import { FreePanel, Inspector } from './lazy-panels.tsx';
import type { placingOf } from './move/index.ts';
import { NavPanel } from './nav/index.ts';
import type { FreeView } from './use-free-view.ts';
import type { SettingsView } from './use-settings-view.ts';

interface InspectorSwitchProps {
  core: EditorCore;
  selected: Section | undefined;
  freeView: FreeView;
  settings: SettingsView;
  catalog: OwnCatalog;
  appHintOf: (section: Section) => AppHintView | undefined;
  placing: ReturnType<typeof placingOf>;
  width: number;
}

export function InspectorSwitch({
  core,
  selected,
  freeView,
  settings,
  catalog,
  appHintOf,
  placing,
  width,
}: Readonly<InspectorSwitchProps>): ReactNode {
  const { locale, site, siteId, change, endEdit, select, announce, flash, upload, frame } = core;
  const { free, element, picked, key, tab, showTab } = freeView;
  if (selected && element && picked) {
    return (
      <FreePanel
        key={key}
        locale={locale}
        site={site}
        section={selected}
        element={element}
        name={freeName(locale, element)}
        frame={frame}
        width={width}
        change={change}
        onDone={endEdit}
        onClose={() => {
          select(null);
        }}
        announce={announce}
        upload={upload}
        onDuplicate={() => {
          free.duplicate(picked);
        }}
        onRemove={() => {
          free.remove(picked);
        }}
        onLayer={(layerMove) => {
          free.layer(picked, layerMove);
        }}
        tab={tab}
        onTab={showTab}
        flash={flash}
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
        tab={settings.sectionTab}
        onTab={(next) => {
          settings.showTab(selected.id, next);
        }}
        part={settings.motionPart}
        onPart={(part) => {
          settings.showTab(selected.id, 'animation', part);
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
        announce={announce}
        flash={flash}
        upload={upload}
        placing={placing}
        glassFull={glassOverflow(site.sections.filter((section) => !section.hidden))}
        above={visibleAbove(site, selected.id)}
      />
    );
  }
  return (
    <NavPanel
      locale={locale}
      site={site}
      change={change}
      onDone={endEdit}
      announce={announce}
      upload={upload}
      onClose={() => {
        select(null);
        document.querySelector<HTMLElement>('[data-nav-row]')?.focus();
      }}
    />
  );
}

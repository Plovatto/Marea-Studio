import { createTranslator, studio } from '@marea/i18n';
import type { AnimationPart } from '@marea/schema';
import { createSection, newSectionId } from '../../lib/sections.ts';
import type { EditorCore } from './editor-core.ts';
import { tStyle } from './element-style/index.ts';
import {
  addSection,
  duplicateSection,
  moveSection,
  removeSection,
  renameSection,
  toggleHidden,
  useStableHandlers,
  type EditorStore,
} from './shared/index.ts';
import type { SectionActions } from './section-list.tsx';
import { useShortcuts } from './use-shortcuts.ts';

const t = createTranslator(studio);

interface History {
  undo: () => void;
  redo: () => void;
}

interface SectionActionsOptions {
  core: EditorCore;
  store: EditorStore;
  history: History;
  idle: boolean;
  openTab: (sectionId: string, tab: string, part?: AnimationPart) => void;
}

export function useSectionActions({
  core,
  store,
  history,
  idle,
  openTab,
}: Readonly<SectionActionsOptions>) {
  const { locale, site, selectedId, change, select, announce, flash, frame } = core;

  const move = (id: string, to: number) => {
    if (!change((current) => moveSection(current, id, to))) return;
    const { sections } = store.getState().site;
    const position = sections.findIndex((section) => section.id === id);
    const section = sections[position];
    if (!section) return;
    announce(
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
      if (change((current) => addSection(current, section, selectedId))) select(section.id);
    },
    rename: (id, value) => {
      change((current) => renameSection(current, id, value));
    },
    toggle: (id) => {
      change((current) => toggleHidden(current, id));
    },
    remove: (id) => {
      if (change((current) => removeSection(current, id)) && id === selectedId) select(null);
    },
    duplicate: (id) => {
      const copyId = newSectionId();
      if (!change((current) => duplicateSection(current, id, copyId))) {
        flash(tStyle(locale, 'duplicateRefused'));
        return;
      }
      select(copyId);
      announce(tStyle(locale, 'sectionDuplicated'));
    },
    reveal: (id) => {
      const target = Array.from(frame.current?.querySelectorAll('section') ?? []).find(
        (element) => element.id === id,
      );
      if (target && typeof target.scrollIntoView === 'function') {
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
      }
    },
  });

  const selected = site.sections.find((section) => section.id === selectedId);
  const styleTarget =
    selected ?? site.sections.find((section) => !section.hidden) ?? site.sections[0];
  const openStyle = styleTarget
    ? () => {
        select(styleTarget.id);
        actions.reveal(styleTarget.id);
        openTab(styleTarget.id, 'style');
        announce(tStyle(locale, 'shortcutOpened', { name: styleTarget.name }));
      }
    : undefined;

  useShortcuts({
    undo: () => {
      if (idle) history.undo();
    },
    redo: () => {
      if (idle) history.redo();
    },
    move: (delta) => {
      const index = site.sections.findIndex((section) => section.id === selectedId);
      if (selectedId && index !== -1) move(selectedId, index + delta);
    },
    deselect: () => {
      select(null);
    },
  });

  return { actions, openStyle };
}

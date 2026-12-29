import { jsonBytes, LIMITS, translationBytes, type Site } from '@marea/schema';
import { temporal } from 'zundo';
import { createStore } from 'zustand';
import type { Section } from '../../../lib/sections.ts';

export const HISTORY_LIMIT = 100;

export interface EditorState {
  site: Site;
  selectedId: string | null;
  editing: string | null;
  editBase: Site | null;
  full: boolean;
  change: (operation: (site: Site) => Site, editing?: string, joined?: boolean) => boolean;
  endEdit: () => void;
  cancelEdit: () => void;
  select: (id: string | null) => void;
  adopt: (site: Site, apply: (site: Site) => Site) => void;
}

const sectionSizes = new WeakMap<Section, number>();

const sectionBytes = (section: Section) => {
  const known = sectionSizes.get(section);
  if (known !== undefined) return known;
  const counted = jsonBytes(section);
  sectionSizes.set(section, counted);
  return counted;
};

export const siteBytes = (site: Site) =>
  jsonBytes({ ...site, sections: [] }) +
  site.sections.reduce((total, section) => total + sectionBytes(section), 0) +
  Math.max(0, site.sections.length - 1);

const translationsOverflow = (before: Site, after: Site) => {
  if (after.translations === before.translations) return false;
  const next = translationBytes(after);
  return next > LIMITS.translationBytes && next > translationBytes(before);
};

const overflows = (before: Site, after: Site) => {
  const next = siteBytes(after);
  const siteFull = next > LIMITS.siteBytes && next > siteBytes(before);
  return siteFull || translationsOverflow(before, after);
};

export function createEditorStore(
  initial: Site,
  messagesReady: (site: Site) => boolean = () => true,
) {
  const store = createStore<EditorState>()(
    temporal(
      (set, get) => ({
        site: initial,
        selectedId: null,
        editing: null,
        editBase: null,
        full: false,
        change: (operation, editing, joined) => {
          const before = get();
          if (!messagesReady(before.site)) return false;
          const site = operation(before.site);
          if (site === before.site || !messagesReady(site)) return false;
          if (overflows(before.site, site)) {
            set({ full: true });
            return false;
          }
          const history = store.temporal.getState();
          if (joined || (editing && editing === before.editing)) history.pause();
          const continuing = editing !== undefined && editing === before.editing;
          const base = editing ? before.site : null;
          set({
            site,
            editing: editing ?? null,
            editBase: continuing ? before.editBase : base,
            full: false,
          });
          history.resume();
          return true;
        },
        endEdit: () => {
          set({ editing: null, editBase: null });
        },
        cancelEdit: () => {
          const { editBase } = get();
          if (!editBase) {
            set({ editing: null });
            return;
          }
          const history = store.temporal.getState();
          history.pause();
          set({ site: editBase, editing: null, editBase: null });
          history.resume();
          store.temporal.setState((state) => ({ pastStates: state.pastStates.slice(0, -1) }));
        },
        select: (selectedId) => {
          set({ selectedId, editing: null, editBase: null });
        },
        adopt: (site, apply) => {
          const history = store.temporal.getState();
          history.pause();
          set((state) => ({ site, editBase: state.editBase ? apply(state.editBase) : null }));
          history.resume();
          const move = (states: Partial<{ site: Site }>[]) =>
            states.map((entry) => (entry.site ? { site: apply(entry.site) } : entry));
          store.temporal.setState((state) => ({
            pastStates: move(state.pastStates),
            futureStates: move(state.futureStates),
          }));
        },
      }),
      {
        limit: HISTORY_LIMIT,
        partialize: ({ site }) => ({ site }),
        equality: (before, after) => before.site === after.site,
      },
    ),
  );
  return store;
}

export type EditorStore = ReturnType<typeof createEditorStore>;

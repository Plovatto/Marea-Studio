import { LIMITS, type Site } from '@marea/schema';
import { temporal } from 'zundo';
import { createStore } from 'zustand';

export const HISTORY_LIMIT = 100;

export interface EditorState {
  site: Site;
  selectedId: string | null;
  editing: string | null;
  full: boolean;
  change: (operation: (site: Site) => Site, editing?: string) => boolean;
  endEdit: () => void;
  select: (id: string | null) => void;
}

const size = (site: Site) => new TextEncoder().encode(JSON.stringify(site)).length;

const overflows = (before: Site, after: Site) => {
  const next = size(after);
  return next > LIMITS.siteBytes && next > size(before);
};

export function createEditorStore(initial: Site) {
  const store = createStore<EditorState>()(
    temporal(
      (set, get) => ({
        site: initial,
        selectedId: null,
        editing: null,
        full: false,
        change: (operation, editing) => {
          const before = get();
          const site = operation(before.site);
          if (site === before.site) return false;
          if (overflows(before.site, site)) {
            set({ full: true });
            return false;
          }
          const history = store.temporal.getState();
          if (editing && editing === before.editing) history.pause();
          set({ site, editing: editing ?? null, full: false });
          history.resume();
          return true;
        },
        endEdit: () => {
          set({ editing: null });
        },
        select: (selectedId) => {
          set({ selectedId, editing: null });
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

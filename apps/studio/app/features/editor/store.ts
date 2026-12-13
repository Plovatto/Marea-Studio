import type { Site } from '@marea/schema';
import { temporal } from 'zundo';
import { createStore } from 'zustand';

export const HISTORY_LIMIT = 100;

export interface EditorState {
  site: Site;
  selectedId: string | null;
  change: (operation: (site: Site) => Site) => void;
  select: (id: string | null) => void;
}

export const createEditorStore = (initial: Site) =>
  createStore<EditorState>()(
    temporal(
      (set) => ({
        site: initial,
        selectedId: null,
        change: (operation) => {
          set((state) => {
            const site = operation(state.site);
            return site === state.site ? state : { site };
          });
        },
        select: (selectedId) => {
          set({ selectedId });
        },
      }),
      {
        limit: HISTORY_LIMIT,
        partialize: ({ site }) => ({ site }),
        equality: (before, after) => before.site === after.site,
      },
    ),
  );

export type EditorStore = ReturnType<typeof createEditorStore>;

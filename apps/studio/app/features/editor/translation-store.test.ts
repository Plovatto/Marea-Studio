import {
  disableApp,
  dropTranslation,
  enableApp,
  markStillValid,
  reviewAll,
  setTranslationConfig,
  setTranslationText,
} from '@marea/apps-kit';
import type { Site, TranslationConfig } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { createSection } from '../../lib/sections.ts';
import { adoptTranslations } from './translation-adopt.ts';
import { baseSite, entryFor, fullEntries, translating } from './translation-fixture.ts';
import { createEditorStore } from './store.ts';

const TITLE = 'meta.title';
const pricing = createSection('pricing', 'pricing0002', 'pt-BR');

const roundTrip = (initial: Site, operation: (site: Site) => Site) => {
  const store = createEditorStore(initial);
  const changed = store.getState().change(operation);
  const after = store.getState().site;
  store.temporal.getState().undo();
  const undone = store.getState().site;
  store.temporal.getState().redo();
  return { changed, after, undone, redone: store.getState().site, initial };
};

describe('translation operations in the editor history', () => {
  it('turns the app on and off with undo and redo', () => {
    const on = roundTrip(baseSite, (site) => enableApp(site, 'translation', pricing));

    expect(on.after.apps.translation?.enabled).toBe(true);
    expect(on.undone).toBe(baseSite);
    expect(on.redone).toBe(on.after);
    const off = roundTrip(on.after, (site) => disableApp(site, 'translation'));
    expect(off.after.apps.translation?.enabled).toBe(false);
    expect(off.undone).toBe(on.after);
  });

  it('changes the configuration with undo and redo', () => {
    const site = translating(['en']);
    const config: TranslationConfig = {
      languages: ['en', 'es'],
      switcher: 'footer',
      doNotTranslate: ['Loja'],
    };
    const run = roundTrip(site, (current) => setTranslationConfig(current, config));

    expect(run.after.apps.translation?.config.languages).toEqual(['en', 'es']);
    expect(run.undone).toBe(site);
    expect(run.redone).toBe(run.after);
  });

  it('edits a text by hand with undo and redo', () => {
    const site = translating(['en']);
    const run = roundTrip(site, (current) => setTranslationText(current, 'en', TITLE, 'Shop'));

    expect(run.after.translations?.en?.[TITLE]?.status).toBe('manual');
    expect(run.undone).toBe(site);
    expect(run.redone).toBe(run.after);
  });

  it('marks a stale text valid, reviews all and drops one, each with undo', () => {
    const stale = translating(['en'], {
      en: { ...fullEntries('EN'), [TITLE]: entryFor('older', 'Old', 'manual') },
    });
    const valid = roundTrip(stale, (site) => markStillValid(site, 'en', TITLE));
    const all = roundTrip(stale, (site) => reviewAll(site, 'en'));
    const dropped = roundTrip(stale, (site) => dropTranslation(site, 'en', TITLE));

    expect(valid.after.translations?.en?.[TITLE]?.status).toBe('reviewed');
    expect(all.after.translations?.en?.[TITLE]?.status).toBe('reviewed');
    expect(dropped.after.translations?.en?.[TITLE]).toBeUndefined();
    for (const run of [valid, all, dropped]) {
      expect(run.undone).toBe(stale);
      expect(run.redone).toBe(run.after);
    }
  });

  it('does not touch the history for an operation that changes nothing', () => {
    const site = translating(['en']);
    const store = createEditorStore(site);

    expect(store.getState().change((current) => reviewAll(current, 'en'))).toBe(false);
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });
});

describe('adopting the translations of a publish', () => {
  const stored = { en: fullEntries('EN') };

  it('puts the same translations in the site, the history and the unfinished edit', () => {
    const store = createEditorStore(translating(['en']));
    store.getState().change((site) => setTranslationText(site, 'en', TITLE, 'Shop'));
    store.getState().change((site) => ({ ...site, meta: { ...site.meta, description: 'x' } }));
    store.temporal.getState().undo();
    const apply = adoptTranslations(stored);

    store.getState().adopt(apply(store.getState().site), apply);

    const state = store.getState();
    expect(state.site.translations).toBe(stored);
    expect(
      store.temporal.getState().pastStates.every((entry) => entry.site?.translations === stored),
    ).toBe(true);
    expect(
      store.temporal.getState().futureStates.every((entry) => entry.site?.translations === stored),
    ).toBe(true);
    store.temporal.getState().redo();
    expect(store.getState().site.translations).toBe(stored);
    expect(store.getState().site.meta.description).toBe('x');
  });

  it('maps the same site to the same object, so the publish state can be compared by identity', () => {
    const apply = adoptTranslations(stored);
    const site = translating(['en']);

    expect(apply(site)).toBe(apply(site));
    expect(apply(site).translations).toBe(stored);
    expect(adoptTranslations(undefined)(site).translations).toBeUndefined();
  });
});

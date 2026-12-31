import {
  disableApp,
  dropTranslation,
  enableApp,
  markStillValid,
  reviewAll,
  setTranslationConfig,
  setTranslationText,
} from '@marea/apps-kit';
import { siteSchema, withTranslations, type Site, type TranslationConfig } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { createSection } from '../../../lib/sections.ts';
import { adoptTranslations } from './translation-adopt.ts';
import { baseSite, entryFor, fullEntries, translating } from './translation-fixture.ts';
import { createEditorStore } from '../shared/index.ts';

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
  const server = { en: fullEntries('EN') };
  const sent = translating(['en']);
  const other = Object.keys(server.en).find((id) => id !== TITLE) ?? '';
  const adopt = adoptTranslations(server, sent);

  it('takes the translations of the server when nothing was touched meanwhile', () => {
    expect(adopt(sent).translations).toEqual(server);
  });

  it('keeps a manual text written while the publish ran and takes the rest from the server', () => {
    const edited = setTranslationText(sent, 'en', TITLE, 'Hand made');
    const merged = adopt(edited).translations?.en;

    expect(merged?.[TITLE]).toBe(edited.translations?.en?.[TITLE]);
    expect(merged?.[other]).toBe(server.en[other]);
  });

  it('keeps a text discarded or marked valid meanwhile', () => {
    const stale = translating(['en'], {
      en: { ...server.en, [TITLE]: entryFor('older', 'Old', 'manual') },
    });
    const apply = adoptTranslations(
      { en: { ...server.en, [TITLE]: entryFor('older', 'Old', 'stale') } },
      stale,
    );

    const discarded = dropTranslation(stale, 'en', TITLE);
    const valid = markStillValid(stale, 'en', TITLE);

    expect(apply(discarded).translations?.en?.[TITLE]).toBeUndefined();
    expect(apply(valid).translations?.en?.[TITLE]?.status).toBe('reviewed');
    expect(apply(stale).translations?.en?.[TITLE]?.status).toBe('stale');
  });

  it('forgets a language removed meanwhile and stays valid for the schema', () => {
    const both = translating(['en', 'es'], { en: server.en, es: fullEntries('ES') });
    const apply = adoptTranslations({ en: server.en, es: fullEntries('ES') }, both);
    const removed = setTranslationConfig(both, {
      languages: ['en'],
      switcher: 'top',
      doNotTranslate: [],
    });

    const merged = apply(removed);

    expect(Object.keys(merged.translations ?? {})).toEqual(['en']);
    expect(siteSchema.safeParse(merged).success).toBe(true);
  });

  it('puts the translations in the history without breaking states from before the app was on', () => {
    const store = createEditorStore(baseSite);
    store.getState().change((site) => enableApp(site, 'translation', pricing));
    const turnedOn = store.getState().site;
    const apply = adoptTranslations(server, turnedOn);

    store.getState().adopt(apply(turnedOn), apply);

    expect(store.getState().site.translations).toEqual(server);
    store.temporal.getState().undo();
    const before = store.getState().site;
    expect(before.apps.translation).toBeUndefined();
    expect(before.translations).toBeUndefined();
    expect(siteSchema.safeParse(before).success).toBe(true);
    store.temporal.getState().redo();
    expect(siteSchema.safeParse(store.getState().site).success).toBe(true);
  });

  it('keeps the undo of a manual edit made before the publish', () => {
    const store = createEditorStore(sent);
    store.getState().change((site) => setTranslationText(site, 'en', TITLE, 'Hand made'));
    const edited = store.getState().site;
    const apply = adoptTranslations(
      { en: { ...server.en, [TITLE]: edited.translations?.en?.[TITLE] ?? entryFor('x', 'x') } },
      edited,
    );

    store.getState().adopt(apply(edited), apply);
    store.temporal.getState().undo();

    expect(store.getState().site.translations?.en?.[TITLE]).toBeUndefined();
  });

  it('maps the same site to the same object, so the publish state can be compared by identity', () => {
    expect(adopt(sent)).toBe(adopt(sent));
    expect(adoptTranslations(undefined, sent)(sent).translations).toBeUndefined();
  });
});

describe('size limit of the translations', () => {
  const junk = (from: number, count: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_unused, index) => [
        `junk.${String(from + index)}`,
        entryFor('x', 'a'.repeat(2000)),
      ]),
    );
  const withJunk = (site: Site, from: number, count: number): Site =>
    withTranslations(site, { en: { ...site.translations?.en, ...junk(from, count) } });

  it('refuses an edit that pushes the translations over their own cap even when the site fits', () => {
    const store = createEditorStore(withJunk(translating(['en']), 0, 70));

    expect(store.getState().change((site) => withJunk(site, 100, 40))).toBe(false);
    expect(store.getState().full).toBe(true);
    expect(store.getState().change((site) => withJunk(site, 100, 2))).toBe(true);
  });
});

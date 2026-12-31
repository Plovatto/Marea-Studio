import { enableApp } from '@marea/apps-kit';
import { applyEffect, colorsOf } from '@marea/effects';
import { LIMITS, siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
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
import { applyReadyStyle, matchingReadyStyle, READY_STYLES } from '../appearance/index.ts';
import { createEditorStore, HISTORY_LIMIT } from './store.ts';
import { createSection, newSectionId, SECTION_TYPES } from '../../../lib/sections.ts';
import { defaultSite } from '../../../sites/default-site.ts';

const site = defaultSite('Loja', 'pt-BR');
const ids = (value: typeof site) => value.sections.map((section) => section.id);
const faq = () => createSection('faq', newSectionId(), 'en');

describe('section operations', () => {
  it.each(SECTION_TYPES)('creates a valid %s section with a unique id', (type) => {
    const first = addSection(site, createSection(type, newSectionId(), 'pt-BR'), null);
    const second = addSection(first, createSection(type, newSectionId(), 'pt-BR'), null);

    expect(siteSchema.safeParse(second).success).toBe(true);
    expect(new Set(ids(second)).size).toBe(second.sections.length);
  });

  it('adds below the given section, or at the end', () => {
    const section = faq();

    expect(ids(addSection(site, section, 'hero000001'))[1]).toBe(section.id);
    expect(ids(addSection(site, section, null)).at(-1)).toBe(section.id);
    expect(ids(addSection(site, section, 'missing000')).at(-1)).toBe(section.id);
  });

  it('stops at the section limit', () => {
    let full = site;
    while (full.sections.length < LIMITS.sections) full = addSection(full, faq(), null);

    expect(addSection(full, faq(), null)).toBe(full);
  });

  it('removes a section together with every link to it', () => {
    const removed = removeSection(site, 'pricing0001');

    expect(removed.nav.button).not.toHaveProperty('targetSectionId');
    expect(siteSchema.safeParse(removed).success).toBe(true);
    expect(removeSection(removed, 'faq0000001').nav.links).toEqual([]);
    expect(removeSection(site, 'missing000')).toBe(site);
  });

  it('unlinks a free button that points to the removed section', () => {
    const button = {
      id: 'freebtn001',
      kind: 'botao' as const,
      x: 0,
      y: 0,
      w: 190,
      rot: 0,
      z: 1,
      opacity: 100 as const,
      text: 'Ver',
      size: 'm' as const,
    };
    const linked = {
      ...site,
      sections: site.sections.map((section, index) =>
        index === 0
          ? { ...section, free: [{ ...button, targetSectionId: 'pricing0001' }] }
          : section,
      ),
    };
    const removed = removeSection(linked, 'pricing0001');

    expect(removed.sections[0]?.free).toEqual([button]);
    expect(removed.sections[1]).toBe(linked.sections[1]);
    expect(siteSchema.safeParse(removed).success).toBe(true);
  });

  it('can empty the page', () => {
    const empty = ids(site).reduce(removeSection, site);

    expect(empty.sections).toEqual([]);
    expect(siteSchema.safeParse(empty).success).toBe(true);
  });

  it('moves within the page and ignores moves past the ends', () => {
    expect(ids(moveSection(site, 'benefits01', 0))[0]).toBe('benefits01');
    expect(ids(moveSection(site, 'hero000001', 99)).at(-1)).toBe('hero000001');
    expect(moveSection(site, 'hero000001', -1)).toBe(site);
    expect(moveSection(site, 'missing000', 2)).toBe(site);
  });

  it('hides and shows a section', () => {
    const hidden = toggleHidden(site, 'hero000001');

    expect(hidden.sections[0]?.hidden).toBe(true);
    expect(toggleHidden(hidden, 'hero000001').sections[0]?.hidden).toBe(false);
  });

  it('renames with a trimmed name', () => {
    const renamed = renameSection(site, 'hero000001', '  Capa 🌊  ');

    expect(renamed.sections[0]?.name).toBe('Capa 🌊');
  });

  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['too long', 'a'.repeat(LIMITS.sectionName + 1)],
    ['two lines', 'a\u000Ab'],
  ])('refuses a %s name', (_case, name) => {
    expect(renameSection(site, 'hero000001', name)).toBe(site);
  });
});

describe('font pair', () => {
  it('sets both fonts at once and keeps the same site when nothing changes', () => {
    const site = defaultSite('Loja', 'pt-BR');
    const changed = setFonts(site, 'Lora', 'Karla', 800);

    expect(changed.theme).toEqual({
      ...site.theme,
      fontHeading: 'Lora',
      fontBody: 'Karla',
      headingWeight: 800,
    });
    expect(setFonts(changed, 'Lora', 'Karla', 800)).toBe(changed);
    expect(setFonts(changed, 'Lora', 'Karla', 400)).not.toBe(changed);
  });
});

describe('editor history', () => {
  it('undoes and redoes a removal, restoring its links', () => {
    const store = createEditorStore(site);

    store.getState().change((current) => removeSection(current, 'pricing0001'));
    store.temporal.getState().undo();
    expect(store.getState().site).toBe(site);

    store.temporal.getState().redo();
    expect(ids(store.getState().site)).not.toContain('pricing0001');
  });

  it('records no step for a selection or a change without effect', () => {
    const store = createEditorStore(site);

    store.getState().select('hero000001');
    store.getState().change((current) => moveSection(current, 'hero000001', 0));

    expect(store.temporal.getState().pastStates).toEqual([]);
  });

  it('keeps a limited number of steps', () => {
    const store = createEditorStore(site);

    for (let step = 0; step <= HISTORY_LIMIT; step += 1) {
      store.getState().change((current) => toggleHidden(current, 'hero000001'));
    }

    expect(store.temporal.getState().pastStates).toHaveLength(HISTORY_LIMIT);
  });
});

describe('own styles picked by the assistant', () => {
  const own = { id: 'ownstyle01', name: 'Neon' };
  const styled = siteSchema.parse({
    ...site,
    theme: { ...site.theme, customButton: own.id, customCard: own.id },
    customStyles: { buttons: [own], cards: [own] },
  });

  it('drops the own button when a built-in button is picked, even the current one', () => {
    const next = setTheme(styled, 'button', styled.theme.button);
    expect(next.theme).not.toHaveProperty('customButton');
    expect(next.theme.customCard).toBe(own.id);
    expect(next.customStyles).toBe(styled.customStyles);
  });

  it('drops the own card when a built-in card is picked', () => {
    const next = setTheme(styled, 'card', 'neon');
    expect(next.theme).not.toHaveProperty('customCard');
    expect(next.theme.customButton).toBe(own.id);
  });

  it('keeps own styles when another field changes and returns the same site for no change', () => {
    expect(setTheme(styled, 'accent', '#112233').theme.customButton).toBe(own.id);
    const plain = setTheme(site, 'button', site.theme.button);
    expect(plain).toBe(site);
  });

  it('marks no ready style while an own style is picked', () => {
    const [ready] = READY_STYLES;
    if (!ready) throw new Error('no ready style');
    const applied = applyReadyStyle(site, ready.id);
    expect(matchingReadyStyle(applied.theme)).toBe(ready.id);
    expect(matchingReadyStyle({ ...applied.theme, customButton: own.id })).toBeUndefined();
    expect(matchingReadyStyle({ ...applied.theme, customCard: own.id })).toBeUndefined();
  });

  it('drops both own styles when a ready style is applied, even the matching one', () => {
    const [ready] = READY_STYLES;
    if (!ready) throw new Error('no ready style');
    const matching = siteSchema.parse({ ...styled, theme: { ...styled.theme, ...ready.theme } });
    const next = applyReadyStyle(matching, ready.id);
    expect(next.theme).not.toHaveProperty('customButton');
    expect(next.theme).not.toHaveProperty('customCard');
    const applied = applyReadyStyle(site, ready.id);
    expect(applyReadyStyle(applied, ready.id)).toBe(applied);
  });
});

describe('removing an own style', () => {
  const first = { id: 'ownstyle01', name: 'Neon' };
  const second = { id: 'ownstyle02', name: 'Onda' };
  const styled = siteSchema.parse({
    ...site,
    theme: { ...site.theme, customButton: first.id, customCard: first.id },
    customStyles: { buttons: [first, second], cards: [first] },
  });

  it('drops the picked item and its pick, only in its own catalog', () => {
    const next = removeCustomStyle(styled, 'buttons', first.id);
    expect(next.customStyles.buttons).toEqual([second]);
    expect(next.customStyles.cards).toBe(styled.customStyles.cards);
    expect(next.theme).not.toHaveProperty('customButton');
    expect(next.theme.customCard).toBe(first.id);
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('keeps the pick when another item goes', () => {
    const next = removeCustomStyle(styled, 'buttons', second.id);
    expect(next.theme.customButton).toBe(first.id);
    expect(next.customStyles.buttons).toEqual([first]);
  });

  it('returns the same site for an unknown id or an id of another kind', () => {
    expect(removeCustomStyle(styled, 'buttons', 'missing000')).toBe(styled);
    expect(removeCustomStyle(styled, 'cards', second.id)).toBe(styled);
  });

  it('comes back with its pick on undo', () => {
    const store = createEditorStore(styled);
    store.getState().change((current) => removeCustomStyle(current, 'cards', first.id));
    expect(store.getState().site.theme).not.toHaveProperty('customCard');
    store.temporal.getState().undo();
    expect(store.getState().site).toBe(styled);
  });
});

describe('removing an own background', () => {
  const preset = {
    id: 'ownstyle01',
    name: 'Areia',
    background: { type: 'cor', color: '#F4E9D8' },
  };
  const styled = siteSchema.parse({
    ...site,
    sections: site.sections.map((section) => ({ ...section, background: preset.background })),
    customStyles: { buttons: [], cards: [], backgrounds: [preset] },
  });

  it('drops the preset and leaves the sections that copied it', () => {
    const next = removeCustomStyle(styled, 'backgrounds', preset.id);
    expect(next.customStyles.backgrounds).toEqual([]);
    expect(next.sections).toBe(styled.sections);
    expect(next.theme).toEqual(styled.theme);
  });
});

describe('removeSection with an app', () => {
  it('turns the app off for good when its section is removed', () => {
    const on = enableApp(site, 'plans', createSection('pricing', 'pricing0002', 'pt-BR'));
    const removed = removeSection(on, 'pricing0001');

    expect(on.apps.plans?.config.sectionId).toBe('pricing0001');
    expect(removed.apps).toEqual({});
    expect(siteSchema.safeParse(removed).success).toBe(true);
    expect(removeSection(on, 'faq0000001').apps).toEqual(on.apps);
  });
});

describe('effects follow the theme', () => {
  const effect = (theme: typeof site.theme) => {
    const result = applyEffect(undefined, { id: 'btn-neon', intensity: 'medium' }, colorsOf(theme));
    if (!result.ok) throw new Error('refused');
    return result.style;
  };
  const glowing = {
    ...site,
    sections: site.sections.map((section) =>
      section.id === 'hero000001' ? { ...section, style: effect(site.theme) } : section,
    ),
  };

  it('re-expands an applied effect when a theme color changes', () => {
    const next = setTheme(glowing, 'accent', '#B91C1C');
    expect(next.sections[0]?.style).toEqual(effect({ ...site.theme, accent: '#B91C1C' }));
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('re-expands an applied effect when a ready style is picked', () => {
    const next = applyReadyStyle(glowing, 'elegantNight');
    expect(next.sections[0]?.style).toEqual(effect(next.theme));
  });

  it('keeps the section as it is when only a font changes', () => {
    expect(setTheme(glowing, 'fontBody', 'Lora').sections).toBe(glowing.sections);
  });
});

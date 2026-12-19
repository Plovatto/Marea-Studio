import { LIMITS, siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  addSection,
  moveSection,
  newSectionId,
  removeSection,
  renameSection,
  setFonts,
  toggleHidden,
} from './ops.ts';
import { createEditorStore, HISTORY_LIMIT } from './store.ts';
import { createSection, SECTION_TYPES } from '../../lib/sections.ts';
import { defaultSite } from '../../sites/default-site.ts';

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

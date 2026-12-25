import { siteSchema } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite, type EditorView } from '../src/index.ts';
import {
  beforeAfter,
  benefits,
  cardFan,
  cardStack,
  carousel,
  faq,
  hero,
  pricing,
  prizeWheel,
  scratchCard,
  site,
  tiltCards,
} from './fixtures.ts';

const EDITOR_ATTRIBUTES =
  / (?:data-field|data-item|data-line|data-part|data-picked|data-selected|tabindex|aria-describedby)="[^"]*"/g;

const BLOCK_TAB_STOPS =
  /(class="(?:mb-items mb-deck|mb-items mb-fan|mb-carousel|mb-compare-line)"(?: role="(?:region|group|slider)")?) tabindex="0"/g;

const BLOCK_BUTTONS = /<button type="button" class="(?:mb-button|mb-scratch-key)"[^>]*>/g;

const shown = siteSchema.parse({
  ...site,
  sections: site.sections.filter((section) => section.type !== 'booking'),
  apps: {
    contact_form: { enabled: true, config: { sectionId: 'contactsec01', notify: true } },
    mailing_list: { enabled: true, config: { sectionId: 'newslettr01' } },
  },
});

const published = () => renderToStaticMarkup(renderSite(shown, 'pt-BR'));

const withoutBlockStops = (page: string) => page.replaceAll(BLOCK_TAB_STOPS, '$1');

const draw = (view: Partial<EditorView> = {}) =>
  renderToStaticMarkup(renderSite(shown, 'pt-BR', { selectedId: null, picked: null, ...view }));

const sectionOf = (page: string, id: string) => {
  const start = page.indexOf(`<section id="${id}"`);
  return page.slice(start, page.indexOf('</section>', start));
};

describe('editor marks', () => {
  it('leaves the published output free of any editor attribute', () => {
    const page = published();
    expect(page.match(BLOCK_TAB_STOPS)).toHaveLength(4);
    expect(withoutBlockStops(page)).not.toMatch(EDITOR_ATTRIBUTES);
  });

  it('only adds attributes: removing them gives the published output back', () => {
    const view = { selectedId: hero.id, picked: { field: 'title', editing: false } };
    expect(draw(view).replaceAll(EDITOR_ATTRIBUTES, '')).toBe(withoutBlockStops(published()));
    expect(draw().replaceAll(EDITOR_ATTRIBUTES, '')).toBe(withoutBlockStops(published()));
  });

  it('marks the text of the hero with its field and the part that can leave the page', () => {
    const section = sectionOf(draw(), hero.id);
    expect(section).toContain('data-field="title" data-part="titulo"');
    expect(section).toContain('data-field="subtitle" data-part="texto"');
    expect(section).toContain('data-field="cta" data-part="botoes"');
  });

  it('marks item texts with the item id and plan features with their line', () => {
    const page = draw();
    const [firstBenefit] = benefits.items;
    const [firstPlan] = pricing.items;
    expect(sectionOf(page, benefits.id)).toContain(
      `data-field="title" data-item="${firstBenefit?.id ?? ''}"`,
    );
    const plan = sectionOf(page, pricing.id);
    expect(plan).toContain(
      `data-field="features" data-item="${firstPlan?.id ?? ''}" data-line="0"`,
    );
    expect(plan).toContain(`data-field="button.text" data-item="${firstPlan?.id ?? ''}"`);
    expect(plan).not.toMatch(/data-field="name"[^>]*data-part/);
  });

  it('marks the card texts of the four interactive blocks', () => {
    const page = draw();
    const cards = [tiltCards, cardFan, carousel] as const;
    for (const section of cards) {
      const first = section.items[0]?.id ?? '';
      expect(sectionOf(page, section.id)).toContain(`data-field="title" data-item="${first}"`);
      expect(sectionOf(page, section.id)).toContain(`data-field="text" data-item="${first}"`);
    }
    const quote = cardStack.items[0]?.id ?? '';
    expect(sectionOf(page, cardStack.id)).toContain(`data-field="text" data-item="${quote}"`);
    expect(sectionOf(page, cardStack.id)).toContain(`data-field="author" data-item="${quote}"`);
  });

  it('makes the stack, fan and carousel tab stops only in the selected section', () => {
    const stops = (page: string) => page.match(BLOCK_TAB_STOPS) ?? [];
    expect(stops(draw())).toHaveLength(0);
    for (const section of [cardStack, cardFan, carousel, beforeAfter]) {
      const page = draw({ selectedId: section.id });
      expect(stops(sectionOf(page, section.id))).toHaveLength(1);
      expect(stops(page)).toHaveLength(1);
    }
  });

  it('keeps the wheel and scratch card buttons out of the tab order outside the selected section', () => {
    const buttons = (page: string) => page.match(BLOCK_BUTTONS) ?? [];
    expect(buttons(published()).every((button) => !button.includes('tabindex'))).toBe(true);
    expect(buttons(draw())).toHaveLength(2);
    expect(buttons(draw()).every((button) => button.includes('tabindex="-1"'))).toBe(true);
    for (const section of [prizeWheel, scratchCard]) {
      const page = draw({ selectedId: section.id });
      expect(buttons(sectionOf(page, section.id))[0]).not.toContain('tabindex');
      expect(buttons(page).filter((button) => button.includes('tabindex="-1"'))).toHaveLength(1);
    }
  });

  it('marks the question and answer of each faq item', () => {
    const section = sectionOf(draw(), faq.id);
    expect(section).toContain('data-field="question"');
    expect(section).toContain('data-field="answer"');
  });

  it('makes only the parts of the selected section tab stops, and marks it selected', () => {
    const page = draw({ selectedId: hero.id });
    expect(sectionOf(page, hero.id)).toContain('tabindex="0"');
    expect(sectionOf(page, hero.id)).toContain('data-selected="true"');
    expect(sectionOf(page, benefits.id)).not.toContain('tabindex');
    expect(sectionOf(page, benefits.id)).not.toContain('data-selected');
  });

  it('points the tab stops of the selected section to the hint, and no other part', () => {
    const page = draw({ selectedId: hero.id, hintId: 'hint-1' });
    expect(sectionOf(page, hero.id)).toMatch(/data-field="title"[^>]*aria-describedby="hint-1"/);
    expect(sectionOf(page, benefits.id)).not.toContain('aria-describedby');
    expect(draw({ hintId: 'hint-1' })).not.toContain('aria-describedby');
  });

  it('keeps the button row out of the tab order because its links are tab stops', () => {
    const page = draw({ selectedId: hero.id, hintId: 'hint-1' });
    expect(sectionOf(page, hero.id)).toMatch(/data-field="cta"[^>]*aria-describedby/);
    expect(sectionOf(page, hero.id)).not.toMatch(/data-field="cta"[^>]*tabindex/);
  });

  it('keeps the question out of the tab order because the summary already is one', () => {
    const page = draw({ selectedId: faq.id });
    expect(sectionOf(page, faq.id)).not.toMatch(/data-field="question"[^>]*tabindex/);
    expect(sectionOf(page, faq.id)).toMatch(/data-field="answer"[^>]*tabindex="0"/);
  });

  it('marks the picked part, and the editing state, only in the selected section', () => {
    const [plan] = pricing.items;
    const picked = { field: 'title', item: undefined, line: undefined, editing: false };
    const page = draw({ selectedId: hero.id, picked });
    expect(sectionOf(page, hero.id)).toMatch(/data-field="title"[^>]*data-picked="true"/);
    expect(page.match(/data-picked/g)).toHaveLength(1);
    const editing = draw({ selectedId: hero.id, picked: { ...picked, editing: true } });
    expect(sectionOf(editing, hero.id)).toContain('data-picked="editing"');
    const line = draw({
      selectedId: pricing.id,
      picked: { field: 'features', item: plan?.id, line: 0, editing: false },
    });
    expect(line.match(/data-picked/g)).toHaveLength(1);
    expect(line).toMatch(/data-line="0"[^>]*data-picked="true"/);
  });

  it('renders hostile text as text with the marks on', () => {
    const hostile = '<img src=x onerror=x()>';
    const page = renderToStaticMarkup(
      renderSite(
        { ...site, sections: [{ ...hero, content: { ...hero.content, title: hostile } }] },
        'pt-BR',
        { selectedId: hero.id, picked: null },
      ),
    );
    expect(page).not.toContain('<img');
    expect(page).toContain('&lt;img');
  });
});

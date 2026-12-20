import { describe, expect, it } from 'vitest';
import { freeForm, sectionForm } from './form.ts';
import { LIMITS } from './limits.ts';

const paths = (fields: readonly { path: readonly string[] }[]) =>
  fields.map((field) => field.path.join('.'));

describe('sectionForm', () => {
  it('lists the text fields of the content with their bounds', () => {
    const { content, item, maxItems } = sectionForm('hero');

    expect(paths(content)).toEqual(['title', 'subtitle', 'eyebrow', 'cta', 'cta2']);
    expect(content[0]).toMatchObject({ min: 0, max: LIMITS.title, multiline: false });
    expect(content[1]).toMatchObject({ max: LIMITS.text, multiline: true });
    expect(item).toEqual([]);
    expect(maxItems).toBe(0);
  });

  it.each([
    ['benefits', ['title', 'text'], LIMITS.benefits],
    ['how_it_works', ['title', 'text'], LIMITS.steps],
    ['pricing', ['name', 'features', 'button.text'], LIMITS.plans],
    ['faq', ['question', 'answer'], LIMITS.questions],
  ] as const)('lists the item fields of %s', (type, expected, max) => {
    const form = sectionForm(type);

    expect(paths(form.item)).toEqual(expected);
    expect(form).toMatchObject({ minItems: 1, maxItems: max });
  });

  it('marks the plan features as a bounded list of lines', () => {
    expect(sectionForm('pricing').item[1]).toMatchObject({
      max: LIMITS.planFeature,
      maxLines: LIMITS.planFeatures,
    });
  });

  it('lists the parts each section can take off the page', () => {
    expect(sectionForm('hero').parts).toEqual([
      'titulo',
      'texto',
      'selo',
      'botoes',
      'btn2',
      'midia',
    ]);
    expect(sectionForm('faq').parts).toEqual(['titulo', 'texto', 'itens']);
    expect(sectionForm('pricing').parts).toEqual(['titulo', 'texto', 'itens', 'botoes']);
    expect(sectionForm('cta').parts).toEqual(['titulo', 'texto', 'botoes']);
  });
});

describe('form reuse', () => {
  it('builds each form once and hands the same one back', () => {
    expect(sectionForm('hero')).toBe(sectionForm('hero'));
    expect(sectionForm('faq')).not.toBe(sectionForm('hero'));
    expect(freeForm('texto')).toBe(freeForm('texto'));
  });
});

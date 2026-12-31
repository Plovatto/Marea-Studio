import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  closestPart,
  itemPosition,
  partKey,
  partName,
  partRule,
  partSelector,
  partText,
  readPart,
  samePart,
  writePart,
  type PartRef,
} from './part-edit.ts';

const site = defaultSite('Loja', 'pt-BR');

const find = (type: string) => {
  const found = site.sections.find((entry) => entry.type === type);
  if (!found) throw new Error(`no ${type} section`);
  return found;
};

const hero = find('hero');
const benefits = find('benefits');
const pricing = find('pricing');
const faq = find('faq');

const title: PartRef = { sectionId: hero.id, field: 'title' };
const firstBenefit = benefits.items[0]?.id ?? '';
const firstPlan = pricing.items[0]?.id ?? '';

describe('part references', () => {
  it('reads the reference from the marks of an element', () => {
    document.body.innerHTML = `<section class="mb-section" id="abc"><p data-field="features" data-item="x1" data-line="2" data-part="itens">t</p></section>`;
    const element = document.querySelector('p');

    expect(element && readPart(element)).toEqual({
      sectionId: 'abc',
      itemId: 'x1',
      field: 'features',
      line: 2,
      hide: 'itens',
    });
  });

  it('ignores an element outside a section or without a field', () => {
    document.body.innerHTML = `<p data-field="title">a</p><section class="mb-section" id="s"><p>b</p></section>`;

    for (const element of document.querySelectorAll('p')) expect(readPart(element)).toBeUndefined();
  });

  it('finds the part of a click on a question summary', () => {
    document.body.innerHTML = `<details><summary><span data-field="question">Q</span><span>+</span></summary></details>`;
    const summary = document.querySelector('summary');

    expect(summary && closestPart(summary)?.getAttribute('data-field')).toBe('question');
    expect(closestPart(document.body)).toBeNull();
  });

  it('compares by section, item, field and line only', () => {
    expect(samePart({ ...title, hide: 'titulo' }, title)).toBe(true);
    expect(samePart(title, { ...title, line: 0 })).toBe(false);
    expect(samePart(title, null)).toBe(false);
  });

  it('builds a stable editing key and a selector from the reference', () => {
    const line = { sectionId: 's1', itemId: 'p1', field: 'features', line: 3 };

    expect(partKey(line)).toBe('s1.p1.features.3');
    expect(partKey(title)).toBe(`${hero.id}.title`);
    expect(partSelector(line)).toBe(
      'section[id="s1"] [data-field="features"][data-item="p1"][data-line="3"]',
    );
  });
});

describe('part text and rules', () => {
  it('reads content, item and line values', () => {
    expect(partText(site, title)).toBe((hero.content as { title: string }).title);
    expect(
      partText(site, { sectionId: benefits.id, itemId: firstBenefit, field: 'text' }),
    ).toBeTypeOf('string');
    const plan = pricing.items[0] as { features: string[] };
    expect(
      partText(site, { sectionId: pricing.id, itemId: firstPlan, field: 'features', line: 1 }),
    ).toBe(plan.features[1]);
    expect(
      partText(site, { sectionId: pricing.id, itemId: firstPlan, field: 'button.text' }),
    ).toBeTypeOf('string');
  });

  it('answers undefined for a missing section, item or line', () => {
    expect(partText(site, { sectionId: 'nope', field: 'title' })).toBeUndefined();
    expect(partText(site, { sectionId: faq.id, itemId: 'nope', field: 'answer' })).toBeUndefined();
    expect(
      partText(site, { sectionId: pricing.id, itemId: firstPlan, field: 'features', line: 99 }),
    ).toBeUndefined();
  });

  it('takes the bounds from the section form', () => {
    expect(partRule(site, title)).toMatchObject({ max: 120, multiline: false });
    expect(partRule(site, { sectionId: hero.id, field: 'subtitle' })).toMatchObject({
      multiline: true,
    });
    expect(partRule(site, { sectionId: faq.id, itemId: 'x', field: 'title' })).toBeUndefined();
  });

  it('names the part from the field label, with the item position when it has one', () => {
    expect(partName('pt-BR', title)).toBe('Título');
    expect(partName('en', title, 2)).toBe('Title, item 2');
    expect(
      itemPosition(site, { sectionId: benefits.id, itemId: firstBenefit, field: 'title' }),
    ).toBe(1);
    expect(
      itemPosition(site, { sectionId: benefits.id, itemId: 'nope', field: 'title' }),
    ).toBeUndefined();
  });
});

describe('writing a part', () => {
  it('writes through the same operations as the side panel', () => {
    const next = writePart(site, title, 'Novo título');

    expect(partText(next, title)).toBe('Novo título');
    expect(next.sections[0]).not.toBe(site.sections[0]);
    expect(next.sections.slice(1).every((entry, index) => entry === site.sections[index + 1])).toBe(
      true,
    );
  });

  it('replaces one line of the plan features and keeps the others', () => {
    const ref = { sectionId: pricing.id, itemId: firstPlan, field: 'features', line: 0 };
    const before = (pricing.items[0] as { features: string[] }).features;
    const next = writePart(site, ref, 'Linha nova');

    expect(partText(next, ref)).toBe('Linha nova');
    expect(partText(next, { ...ref, line: 1 })).toBe(before[1]);
  });

  it('ignores a value that breaks the field rule and returns the same site', () => {
    expect(writePart(site, title, 'a'.repeat(121))).toBe(site);
    expect(
      writePart(site, { sectionId: benefits.id, itemId: firstBenefit, field: 'title' }, ''),
    ).toBe(site);
  });

  it('returns the same site when the text is unchanged or the target is gone', () => {
    expect(writePart(site, title, partText(site, title) ?? '')).toBe(site);
    expect(writePart(site, { sectionId: 'nope', field: 'title' }, 'x')).toBe(site);
  });
});

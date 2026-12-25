import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  applied,
  apply,
  BENEFITS,
  buildSection,
  CTA,
  expectRefused,
  FAQ,
  fixtureSite,
  HERO,
  makeContext,
  MISSING_ID,
  PRICING,
  SECTION_TYPES,
  sectionIn,
  siteOfSize,
} from './tools-fixture.ts';
import { applyToolCall, runTools, type ToolContext } from '../src/index.ts';

const site = fixtureSite();
const ids = (value: typeof site) => value.sections.map((section) => section.id);

const expectRejectedWith = (overrides: Partial<ToolContext>) => {
  const ctx = { ...makeContext(), ...overrides };
  const result = applyToolCall(
    { site, rev: 0 },
    { name: 'add_section', args: { type: 'cta' } },
    ctx,
  );
  expect(result).toMatchObject({ ok: false, code: 'ai.tool_rejected' });
};

describe('update_text', () => {
  it('rewrites a content text and trims it', () => {
    const next = applied(site, 'update_text', {
      sectionId: HERO,
      field: 'title',
      value: '  Fresh title  ',
    });
    expect(sectionIn(next, HERO).content).toMatchObject({ title: 'Fresh title' });
    expect(sectionIn(next, BENEFITS)).toEqual(sectionIn(site, BENEFITS));
  });

  it.each([
    [HERO, 'cta', LIMITS.buttonText],
    [HERO, 'title', LIMITS.title],
    [HERO, 'subtitle', LIMITS.text],
    [CTA, 'button', LIMITS.buttonText],
  ] as const)('accepts the maximum length of %s.%s', (sectionId, field, max) => {
    const value = 'x'.repeat(max);
    const next = applied(site, 'update_text', { sectionId, field, value });
    expect(sectionIn(next, sectionId).content).toMatchObject({ [field]: value });
  });

  it.each([
    [HERO, 'cta', LIMITS.buttonText + 1],
    [HERO, 'title', LIMITS.title + 1],
    [HERO, 'subtitle', LIMITS.text + 1],
    [CTA, 'button', LIMITS.buttonText + 1],
  ] as const)('refuses one character over the limit of %s.%s', (sectionId, field, length) => {
    expectRefused(
      site,
      'update_text',
      { sectionId, field, value: 'x'.repeat(length) },
      length > LIMITS.text ? 'ai.tool_args_invalid' : 'ai.tool_rejected',
    );
  });

  it('keeps markup as plain text', () => {
    const value = '<script>alert(1)</script><style>*{}</style>';
    const next = applied(site, 'update_text', { sectionId: HERO, field: 'subtitle', value });
    expect(sectionIn(next, HERO).content).toMatchObject({ subtitle: value });
  });

  it('refuses a field the section type does not have', () => {
    expectRefused(
      site,
      'update_text',
      { sectionId: FAQ, field: 'cta', value: 'Buy' },
      'ai.tool_rejected',
    );
  });

  it('refuses a text a required field cannot hold', () => {
    const scratch = { ...site, sections: [buildSection('scratch_card', 'scratch0001')] };
    expectRefused(
      scratch,
      'update_text',
      { sectionId: 'scratch0001', field: 'reveal', value: '' },
      'ai.tool_rejected',
    );
  });

  it('refuses control characters and line breaks in a single-line field', () => {
    expectRefused(
      site,
      'update_text',
      { sectionId: HERO, field: 'title', value: 'a\nb' },
      'ai.tool_rejected',
    );
  });

  it.each([
    [{ sectionId: HERO, field: 'class', value: 'x' }],
    [{ sectionId: HERO, field: 'title', value: 'x', style: 'color:red' }],
    [{ sectionId: HERO, field: 'title', value: 'x', class: 'big' }],
    [{ sectionId: HERO, field: 'title' }],
    [{ sectionId: 'Bad Id', field: 'title', value: 'x' }],
    [{ sectionId: HERO, field: 'title', value: 5 }],
  ])('refuses arguments %j', (args) => {
    expectRefused(site, 'update_text', args, 'ai.tool_args_invalid');
  });

  it('refuses a missing section', () => {
    expectRefused(
      site,
      'update_text',
      { sectionId: MISSING_ID, field: 'title', value: 'x' },
      'ai.tool_target_missing',
    );
  });
});

describe('add_section', () => {
  it.each(SECTION_TYPES)('adds a %s section with the default content and a fresh id', (type) => {
    const next = applied(site, 'add_section', { type });
    const added = next.sections.at(-1);
    expect(added).toMatchObject({ type, id: 'new00000001' });
    expect(ids(next).slice(0, -1)).toEqual(ids(site));
  });

  it('keeps the default consent text and no items of a newsletter section, and takes its other texts', () => {
    const plain = applied(site, 'add_section', { type: 'newsletter' }).sections.at(-1);
    const next = applied(site, 'add_section', {
      type: 'newsletter',
      texts: { title: 'Join us' },
      items: [{ title: 'Name', text: 'Your name' }],
    }).sections.at(-1);

    expect(next).toMatchObject({ type: 'newsletter', content: { title: 'Join us' }, items: [] });
    expect(next?.type === 'newsletter' && next.content.consent).toBe(
      plain?.type === 'newsletter' ? plain.content.consent : '',
    );
  });

  it('keeps no items for a booking section and takes its texts', () => {
    const next = applied(site, 'add_section', {
      type: 'booking',
      texts: { title: 'Book now' },
      items: [{ title: 'Name', text: 'Your name' }],
    }).sections.at(-1);

    expect(next).toMatchObject({ type: 'booking', content: { title: 'Book now' }, items: [] });
  });

  it('never lets the assistant write the consent text of a newsletter section', () => {
    expectRefused(
      site,
      'add_section',
      { type: 'newsletter', texts: { consent: 'Invented consent' } },
      'ai.tool_args_invalid',
    );
    expectRefused(
      site,
      'update_text',
      { sectionId: site.sections[0]?.id, field: 'consent', value: 'Invented consent' },
      'ai.tool_args_invalid',
    );
  });

  it('ignores the items sent for a contact section and keeps its default fields', () => {
    const plain = applied(site, 'add_section', { type: 'contact' }).sections.at(-1);
    const next = applied(site, 'add_section', {
      type: 'contact',
      texts: { title: 'Write to us', button: 'Send' },
      items: [{ title: 'Name', text: 'Your name' }],
    });
    const added = next.sections.at(-1);

    expect(added).toMatchObject({ type: 'contact', content: { title: 'Write to us' } });
    expect(added?.items).toEqual(plain?.items);
    expect(added?.items.length).toBeGreaterThan(0);
  });

  it('inserts after the given section', () => {
    const next = applied(site, 'add_section', { type: 'faq', afterSectionId: HERO });
    expect(ids(next)).toEqual([HERO, 'new00000001', BENEFITS, PRICING, FAQ, CTA]);
  });

  it('names the new section when asked', () => {
    const next = applied(site, 'add_section', { type: 'faq', name: 'Doubts' });
    expect(next.sections.at(-1)?.name).toBe('Doubts');
  });

  it('writes the texts, items and variant sent with the section', () => {
    const next = applied(site, 'add_section', {
      type: 'benefits',
      variant: 'lista',
      texts: { title: 'Our breads' },
      items: [
        { title: 'Rye', text: 'Dark and dense' },
        { title: 'Wheat', text: 'Light' },
      ],
    });

    expect(next.sections.at(-1)).toMatchObject({
      id: 'new00000001',
      variant: 'lista',
      content: { title: 'Our breads' },
      items: [
        { id: 'new00000002', title: 'Rye', text: 'Dark and dense' },
        { id: 'new00000003', title: 'Wheat', text: 'Light' },
      ],
    });
  });

  it('completes the plans sent with a new pricing section', () => {
    const next = applied(site, 'add_section', {
      type: 'pricing',
      items: [{ name: 'Basic', buttonText: 'Order' }],
    });

    expect(next.sections.at(-1)?.items).toEqual([
      {
        id: 'new00000002',
        name: 'Basic',
        price: { type: 'on_request' },
        period: 'month',
        features: [],
        highlighted: false,
        button: { text: 'Order' },
      },
    ]);
  });

  it.each([
    ['a variant of another type', { type: 'faq', variant: 'split' }],
    ['a text the type does not have', { type: 'faq', texts: { cta: 'Buy' } }],
    ['items of another type', { type: 'faq', items: [{ prize: 'Gift' }] }],
    ['items in a section without a list', { type: 'cta', items: [{ text: 'Tag' }] }],
    [
      'more items than the type takes',
      {
        type: 'card_fan',
        items: Array.from({ length: LIMITS.fanCards + 1 }, () => ({ title: 'A', text: 'B' })),
      },
    ],
  ])('refuses %s', (_name, args) => {
    expectRefused(site, 'add_section', args, 'ai.tool_rejected');
  });

  it('accepts the 30th section and refuses the 31st', () => {
    const almost = siteOfSize(LIMITS.sections - 1);
    const full = applied(almost, 'add_section', { type: 'cta' });
    expect(full.sections).toHaveLength(LIMITS.sections);
    expectRefused(full, 'add_section', { type: 'cta' }, 'ai.tool_rejected');
  });

  it('refuses defaults of another type', () => {
    expectRejectedWith({ sectionDefaults: () => buildSection('faq', 'default0001') });
  });

  it('refuses a missing anchor', () => {
    expectRefused(
      site,
      'add_section',
      { type: 'faq', afterSectionId: MISSING_ID },
      'ai.tool_target_missing',
    );
  });

  it.each([
    [{ type: 'video' }],
    [{ type: 'hero', html: '<b>x</b>' }],
    [{ type: 'faq', variant: 'huge' }],
    [{ type: 'faq', texts: { html: 'x' } }],
    [{ type: 'faq', items: [] }],
    [{ type: 'faq', items: [{ id: 'mychosenid1', question: 'A', answer: 'B' }] }],
    [{ type: 'hero', name: '' }],
    [{ type: 'hero', name: 'x'.repeat(LIMITS.sectionName + 1) }],
    [{}],
  ])('refuses arguments %j', (args) => {
    expectRefused(site, 'add_section', args, 'ai.tool_args_invalid');
  });

  it('refuses a duplicate id from the id generator', () => {
    expectRejectedWith({ newId: () => HERO });
  });
});

describe('move_section', () => {
  it.each([
    [0, [CTA, HERO, BENEFITS, PRICING, FAQ], CTA],
    [4, [BENEFITS, PRICING, FAQ, CTA, HERO], HERO],
    [2, [BENEFITS, PRICING, HERO, FAQ, CTA], HERO],
  ])('moves to position %i', (toIndex, order, sectionId) => {
    expect(ids(applied(site, 'move_section', { sectionId, toIndex }))).toEqual(order);
  });

  it('keeps the order when the section is already there', () => {
    expect(ids(applied(site, 'move_section', { sectionId: HERO, toIndex: 0 }))).toEqual(ids(site));
  });

  it('moves to the last of 30 sections', () => {
    const full = siteOfSize(LIMITS.sections);
    const next = applied(full, 'move_section', { sectionId: HERO, toIndex: LIMITS.sections - 1 });
    expect(next.sections.at(-1)?.id).toBe(HERO);
  });

  it('refuses a position past the end of the page', () => {
    expectRefused(site, 'move_section', { sectionId: HERO, toIndex: 5 }, 'ai.tool_rejected');
  });

  it.each([-1, LIMITS.sections, 1.5, '2'])('refuses position %j', (toIndex) => {
    expectRefused(site, 'move_section', { sectionId: HERO, toIndex }, 'ai.tool_args_invalid');
  });

  it('refuses a missing section', () => {
    expectRefused(
      site,
      'move_section',
      { sectionId: MISSING_ID, toIndex: 0 },
      'ai.tool_target_missing',
    );
  });
});

describe('set_variant', () => {
  it('changes only the arrangement', () => {
    const next = applied(site, 'set_variant', { sectionId: BENEFITS, variant: 'lista' });

    expect(sectionIn(next, BENEFITS)).toEqual({ ...sectionIn(site, BENEFITS), variant: 'lista' });
  });

  it.each([
    [{ sectionId: BENEFITS, variant: 'split' }, 'ai.tool_rejected'],
    [{ sectionId: BENEFITS, variant: 'huge' }, 'ai.tool_args_invalid'],
    [{ sectionId: BENEFITS }, 'ai.tool_args_invalid'],
    [{ sectionId: BENEFITS, variant: 'lista', css: 'x' }, 'ai.tool_args_invalid'],
    [{ sectionId: MISSING_ID, variant: 'lista' }, 'ai.tool_target_missing'],
  ] as const)('refuses %j with %s', (args, code) => {
    expectRefused(site, 'set_variant', args, code);
  });
});

describe('set_section_hidden', () => {
  it('hides and shows a section', () => {
    const hidden = applied(site, 'set_section_hidden', { sectionId: HERO, hidden: true });
    expect(sectionIn(hidden, HERO).hidden).toBe(true);
    const shown = applied(hidden, 'set_section_hidden', { sectionId: HERO, hidden: false });
    expect(sectionIn(shown, HERO)).toEqual(sectionIn(site, HERO));
  });

  it.each([
    [{ sectionId: HERO, hidden: 'yes' }, 'ai.tool_args_invalid'],
    [{ sectionId: HERO }, 'ai.tool_args_invalid'],
    [{ sectionId: HERO, hidden: true, display: 'none' }, 'ai.tool_args_invalid'],
    [{ sectionId: MISSING_ID, hidden: true }, 'ai.tool_target_missing'],
  ] as const)('refuses %j', (args, code) => {
    expectRefused(site, 'set_section_hidden', args, code);
  });

  it('may hide every section of the page', () => {
    const run = runTools(
      { site, rev: 0 },
      site.sections.map((section) => ({
        name: 'set_section_hidden',
        args: { sectionId: section.id, hidden: true },
      })),
      makeContext(),
    );
    expect(run.steps.every((step) => step.ok)).toBe(true);
    expect(run.site.sections.every((section) => section.hidden)).toBe(true);
  });

  it('reports the refusal of a call without touching the site', () => {
    const result = apply(site, 'set_section_hidden', { sectionId: MISSING_ID, hidden: true });
    expect(result).toEqual({
      ok: false,
      code: 'ai.tool_target_missing',
      params: { tool: 'set_section_hidden' },
    });
  });
});

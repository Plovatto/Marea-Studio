import { LIMITS, siteSchema, testimonialItemId, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  addApprovedTestimonials,
  approvedTestimonialsAnswer,
  disableApp,
  enableApp,
  isTestimonialAdded,
  publishedTestimonialForm,
  testimonialAction,
  visibleModules,
  type ApprovedTestimonial,
} from '../src/index.ts';
import { base } from './fixtures.ts';

const HOST = 'testimsec1';

const section = base.sections.find((entry) => entry.id === HOST);
if (section?.type !== 'testimonials') throw new Error('the example site has no testimonials');

const ID = (index: number) => `01890000-0000-7000-8000-${String(index).padStart(12, '0')}`;

const approved = (
  index: number,
  patch: Partial<ApprovedTestimonial> = {},
): ApprovedTestimonial => ({
  id: ID(index),
  author: `Person ${String(index)}`,
  role: 'Owner',
  text: `Words ${String(index)}`,
  showName: true,
  ...patch,
});

const itemsOf = (site: Site) => {
  const found = site.sections.find((entry) => entry.id === HOST);
  return found?.type === 'testimonials' ? found.items : [];
};

const empty = siteSchema.parse({
  ...base,
  sections: base.sections.map((entry) =>
    entry.id === HOST && entry.type === 'testimonials'
      ? { ...entry, items: [entry.items[0]] }
      : entry,
  ),
});

describe('copying approved testimonials into the section', () => {
  it('adds the name and the role when the person allowed the name', () => {
    const next = addApprovedTestimonials(empty, HOST, [approved(1)], 'Anonymous');

    expect(itemsOf(next).at(-1)).toEqual({
      id: testimonialItemId(ID(1)),
      text: 'Words 1',
      author: 'Person 1',
      role: 'Owner',
    });
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('puts the anonymous label and no role when the name was not allowed', () => {
    const next = addApprovedTestimonials(
      empty,
      HOST,
      [approved(1, { showName: false })],
      'Anonymous',
    );

    expect(itemsOf(next).at(-1)).toEqual({
      id: testimonialItemId(ID(1)),
      text: 'Words 1',
      author: 'Anonymous',
    });
  });

  it('leaves the role out when it is empty', () => {
    const next = addApprovedTestimonials(empty, HOST, [approved(1, { role: '' })], 'Anonymous');

    expect(itemsOf(next).at(-1)).not.toHaveProperty('role');
  });

  it('never adds the same testimonial twice, not even in one batch', () => {
    const once = addApprovedTestimonials(empty, HOST, [approved(1), approved(1)], 'Anonymous');
    const twice = addApprovedTestimonials(once, HOST, [approved(1)], 'Anonymous');

    expect(itemsOf(once)).toHaveLength(itemsOf(empty).length + 1);
    expect(twice).toBe(once);
    expect(isTestimonialAdded(itemsOf(once), ID(1))).toBe(true);
    expect(isTestimonialAdded(itemsOf(once), ID(2))).toBe(false);
  });

  it('stops at 12 items and keeps the order of the choice', () => {
    const chosen = Array.from({ length: 20 }, (_, index) => approved(index + 1));

    const next = addApprovedTestimonials(empty, HOST, chosen, 'Anonymous');

    expect(itemsOf(next)).toHaveLength(LIMITS.testimonials);
    expect(itemsOf(next).at(1)?.id).toBe(testimonialItemId(ID(1)));
    expect(addApprovedTestimonials(next, HOST, [approved(99)], 'Anonymous')).toBe(next);
  });

  it('changes nothing for a section that is not a testimonials section or does not exist', () => {
    const other = base.sections.find((entry) => entry.type === 'faq')?.id ?? '';

    expect(addApprovedTestimonials(empty, other, [approved(1)], 'Anonymous')).toBe(empty);
    expect(addApprovedTestimonials(empty, 'missing0001', [approved(1)], 'Anonymous')).toBe(empty);
  });

  it('changes nothing when a copied text would break the section', () => {
    const long = approved(1, { text: 'a'.repeat(LIMITS.text + 1) });

    expect(addApprovedTestimonials(empty, HOST, [long], 'Anonymous')).toBe(empty);
  });

  it('keeps the manual items and everything else of the site untouched', () => {
    const next = addApprovedTestimonials(empty, HOST, [approved(1)], 'Anonymous');

    expect(itemsOf(next).slice(0, itemsOf(empty).length)).toEqual(itemsOf(empty));
    expect(next.sections.filter((entry) => entry.id !== HOST)).toEqual(
      empty.sections.filter((entry) => entry.id !== HOST),
    );
  });
});

describe('the app on the section', () => {
  it('hosts the section that already exists and turns off without losing it', () => {
    const on = enableApp(empty, 'testimonial_requests', section);

    expect(on.apps.testimonial_requests).toEqual({ enabled: true, config: { sectionId: HOST } });
    expect(on.sections).toEqual(empty.sections);
    expect(disableApp(on, 'testimonial_requests').apps.testimonial_requests?.enabled).toBe(false);
  });

  it('shows the panel module to the owner and the team, never to finance', () => {
    const published = { apps: { testimonial_requests: { enabled: true } } };

    expect(visibleModules(published, 'owner')).toEqual(['testimonials']);
    expect(visibleModules(published, 'equipe')).toEqual(['testimonials']);
    expect(visibleModules(published, 'financeiro')).toEqual([]);
    expect(visibleModules({ apps: { testimonial_requests: { enabled: false } } }, 'owner')).toEqual(
      [],
    );
  });
});

describe('the published page', () => {
  const page = (patch: object = {}, enabled = true) => ({
    apps: { testimonial_requests: { enabled, config: { sectionId: HOST } } },
    sections: [{ id: HOST, type: 'testimonials', hidden: false, hide: {}, ...patch }],
  });

  it('has a live form only while the app is on and the section and its items are shown', () => {
    expect(publishedTestimonialForm(page())).toBe(true);
    expect(publishedTestimonialForm(page({}, false))).toBe(false);
    expect(publishedTestimonialForm(page({ hidden: true }))).toBe(false);
    expect(publishedTestimonialForm(page({ hide: { itens: true } }))).toBe(false);
    expect(publishedTestimonialForm(page({ type: 'faq' }))).toBe(false);
    expect(publishedTestimonialForm(undefined)).toBe(false);
    expect(publishedTestimonialForm({ apps: {}, sections: [] })).toBe(false);
  });
});

describe('the actions of the panel', () => {
  it('takes approve and refuse with an id of version 7, and delete only with a confirmation', () => {
    expect(testimonialAction.safeParse({ action: 'approve', testimonialId: ID(1) }).success).toBe(
      true,
    );
    expect(testimonialAction.safeParse({ action: 'refuse', testimonialId: ID(1) }).success).toBe(
      true,
    );
    expect(
      testimonialAction.safeParse({ action: 'refuse', testimonialId: ID(1), live: true }).success,
    ).toBe(true);
    expect(testimonialAction.safeParse({ action: 'delete', testimonialId: ID(1) }).success).toBe(
      false,
    );
    expect(
      testimonialAction.safeParse({ action: 'delete', testimonialId: ID(1), confirm: true })
        .success,
    ).toBe(true);
    expect(
      testimonialAction.safeParse({ action: 'delete', testimonialId: ID(1), live: true }).success,
    ).toBe(true);
  });

  it.each([
    [
      'an id that is not version 7',
      { action: 'approve', testimonialId: '0189aaaa-0000-4000-8000-000000000000' },
    ],
    ['an unknown action', { action: 'publish', testimonialId: ID(1) }],
    ['an extra field', { action: 'approve', testimonialId: ID(1), status: 'approved' }],
    ['a confirmation on approve', { action: 'approve', testimonialId: ID(1), confirm: true }],
    ['the live warning on approve', { action: 'approve', testimonialId: ID(1), live: true }],
    ['the plain confirmation on refuse', { action: 'refuse', testimonialId: ID(1), confirm: true }],
    ['a live warning that is not true', { action: 'delete', testimonialId: ID(1), live: false }],
  ])('refuses %s', (_label, input) => {
    expect(testimonialAction.safeParse(input).success).toBe(false);
  });
});

describe('the answer to the editor', () => {
  it('takes a list of approved testimonials and refuses an id that is not version 7', () => {
    expect(
      approvedTestimonialsAnswer.safeParse({ more: false, testimonials: [approved(1)] }).success,
    ).toBe(true);
    expect(
      approvedTestimonialsAnswer.safeParse({
        more: false,
        testimonials: [{ ...approved(1), id: 'x' }],
      }).success,
    ).toBe(false);
    expect(approvedTestimonialsAnswer.safeParse({ testimonials: [approved(1)] }).success).toBe(
      false,
    );
  });
});

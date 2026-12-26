import { sectionSchema, siteSchema, type ContactFormConfig, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { PART_NAMES, partNamesOf } from '../src/part-names.ts';
import {
  cardFan,
  cardStack,
  carousel,
  faq,
  gravityTags,
  hero,
  prizeWheel,
  scratchCard,
  site,
} from './fixtures.ts';

const contactInput = {
  ...faq,
  id: 'contactsec1',
  type: 'contact',
  content: { title: 'Talk to us', button: 'Send message' },
  items: [
    {
      id: 'field000001',
      label: 'Your name',
      type: 'name',
      required: true,
    },
  ],
  hide: {},
  offsets: {},
};

const contactWith = (patch: object = {}) => sectionSchema.parse({ ...contactInput, ...patch });

const contact = contactWith();

const config = (patch: Partial<ContactFormConfig> = {}): ContactFormConfig => ({
  sectionId: contact.id,
  notify: true,
  ...patch,
});

const page = (sections: Site['sections'], enabled = true) =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, ...sections],
    apps: { contact_form: { enabled, config: config() } },
  });

describe('parts a page needs', () => {
  it.each([
    [cardStack, 'card-deck'],
    [cardFan, 'card-fan'],
    [carousel, 'carousel'],
    [scratchCard, 'scratch-card'],
    [prizeWheel, 'prize-wheel'],
    [gravityTags, 'gravity-tags'],
  ] as const)('names the part of a %s section', (section, name) => {
    expect(partNamesOf({ apps: {}, sections: [hero, section] })).toEqual([name]);
  });

  it('names nothing for sections that need no part', () => {
    expect(partNamesOf({ apps: {}, sections: [hero] })).toEqual([]);
  });

  it('names each part once however many sections use it', () => {
    expect(partNamesOf({ apps: {}, sections: [cardStack, { ...cardStack, id: 'other' }] })).toEqual(
      ['card-deck'],
    );
  });

  it('skips a part that only a hidden section needs', () => {
    expect(partNamesOf({ apps: {}, sections: [{ ...prizeWheel, hidden: true }] })).toEqual([]);
  });

  it('names the form of an app that is on and hosted by a visible section', () => {
    expect(partNamesOf(page([contact]))).toContain('contact-live');
  });

  it.each([
    ['the app is off', page([contact], false)],
    ['the hosting section is hidden', page([contactWith({ hidden: true })])],
    ['the form is hidden in its section', page([contactWith({ hide: { itens: true } })])],
    ['the hosting section is missing', { ...page([contact]), sections: site.sections }],
  ])('skips the form when %s', (_case, target) => {
    expect(partNamesOf(target)).not.toContain('contact-live');
  });

  it('only names parts that exist', () => {
    const names = partNamesOf(page([contact]));

    expect(names.length).toBeGreaterThan(1);
    expect(names.every((name) => PART_NAMES.includes(name))).toBe(true);
  });
});

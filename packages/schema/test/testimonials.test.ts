import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  ANIMATION_PARTS,
  collectFields,
  imageKeysIn,
  ITEM_MOTION,
  LIMITS,
  MOVABLE_PARTS,
  ownsImageKeys,
  presetAnimation,
  sectionForm,
  sectionSchema,
  siteSchema,
  sourceHashOf,
  translatedSite,
} from '../src/index.ts';
import { frenchOf } from './translation-fixture.ts';

const others = example.sections.filter((entry) => entry.type !== 'testimonials');

const PHOTO = 'sites/site-1/img/photoana001.webp';

const item = (index: number, change: object = {}) => ({
  id: `quote${String(index).padStart(5, '0')}`,
  text: `Great service ${String(index)}`,
  author: 'Ana',
  ...change,
});

const section = (change: object = {}, items: object[] = [item(1)]) => ({
  id: 'testimsec1',
  type: 'testimonials',
  name: 'Testimonials',
  hidden: false,
  showOn: 'todos',
  variant: 'cards',
  padding: 'm',
  align: 'center',
  divider: 'none',
  content: { title: 'What people say' },
  items,
  hide: {},
  offsets: {},
  partStyles: {},
  background: { type: 'tema' },
  animation: presetAnimation('testimonials', 'padrao'),
  free: [],
  ...change,
});

const valid = (candidate: unknown) => sectionSchema.safeParse(candidate).success;

const withItem = (change: object) => section({}, [item(1, change)]);

const siteWith = (photo: string) =>
  siteSchema.parse({
    ...example,
    sections: [...others, section({}, [item(1, { photo })])],
  });

describe('testimonials section', () => {
  it('accepts both variants and rejects any other', () => {
    expect(valid(section({ variant: 'cards' }))).toBe(true);
    expect(valid(section({ variant: 'lista' }))).toBe(true);
    expect(valid(section({ variant: 'padrao' }))).toBe(false);
    expect(valid(section({ variant: '' }))).toBe(false);
  });

  it('takes 1 to the item limit and no more', () => {
    const many = (count: number) =>
      section(
        {},
        Array.from({ length: count }, (_, index) => item(index)),
      );
    expect(valid(many(1))).toBe(true);
    expect(valid(many(LIMITS.testimonials))).toBe(true);
    expect(valid(many(LIMITS.testimonials + 1))).toBe(false);
    expect(valid(many(0))).toBe(false);
  });

  it('rejects two testimonials with the same id', () => {
    expect(valid(section({}, [item(1), item(1)]))).toBe(false);
    expect(valid(section({}, [item(1), item(2)]))).toBe(true);
  });

  it('needs the text and the author, trimmed and within their limits', () => {
    expect(valid(withItem({ text: '' }))).toBe(false);
    expect(valid(withItem({ text: '   ' }))).toBe(false);
    expect(valid(withItem({ text: 'x'.repeat(LIMITS.text) }))).toBe(true);
    expect(valid(withItem({ text: 'x'.repeat(LIMITS.text + 1) }))).toBe(false);
    expect(valid(withItem({ text: 'Linha um\nLinha dois' }))).toBe(true);
    expect(valid(withItem({ author: '' }))).toBe(false);
    expect(valid(withItem({ author: '  ' }))).toBe(false);
    expect(valid(withItem({ author: 'x'.repeat(LIMITS.signature) }))).toBe(true);
    expect(valid(withItem({ author: 'x'.repeat(LIMITS.signature + 1) }))).toBe(false);
    expect(valid(withItem({ author: 'Ana\nRecife' }))).toBe(false);
    const parsed = sectionSchema.parse(withItem({ author: '  João Þór ✨ ', text: ' Ótimo 😀 ' }));
    expect(parsed.items[0]).toMatchObject({ author: 'João Þór ✨', text: 'Ótimo 😀' });
  });

  it('keeps the role optional, on one line and short', () => {
    expect(valid(withItem({}))).toBe(true);
    expect(valid(withItem({ role: '' }))).toBe(true);
    expect(valid(withItem({ role: 'Dona da Padaria · Recife' }))).toBe(true);
    expect(valid(withItem({ role: 'x'.repeat(LIMITS.signature) }))).toBe(true);
    expect(valid(withItem({ role: 'x'.repeat(LIMITS.signature + 1) }))).toBe(false);
    expect(valid(withItem({ role: 'a\nb' }))).toBe(false);
  });

  it('takes the photo only as an image key of the site and refuses anything else', () => {
    expect(valid(withItem({ photo: PHOTO }))).toBe(true);
    for (const photo of [
      '',
      'https://example.com/a.webp',
      'sites/site-1/img/../x.webp',
      'javascript:alert(1)',
      '<img src=x>',
      'sites/site-1/img/photoana001.svg',
      { key: PHOTO },
    ]) {
      expect(valid(withItem({ photo }))).toBe(false);
    }
  });

  it('refuses unknown fields on an item, since a site is data and never code', () => {
    expect(valid(withItem({ html: '<b>x</b>' }))).toBe(false);
    expect(valid(withItem({ title: 'x' }))).toBe(false);
  });

  it('counts the photos as images of the site', () => {
    expect(ownsImageKeys(siteWith(PHOTO), 'site-1')).toBe(true);
    expect(ownsImageKeys(siteWith(PHOTO), 'site-2')).toBe(false);
    expect(ownsImageKeys(siteWith('sites/site-2/img/photoana001.webp'), 'site-1')).toBe(false);
  });

  it('keeps the photo among the image keys that the orphan cleanup finds in the page', () => {
    expect(imageKeysIn(JSON.stringify(siteWith(PHOTO)))).toEqual([PHOTO]);
    const published = siteWith(PHOTO);
    expect(imageKeysIn(JSON.stringify({ ...published, sections: [] }))).toEqual([]);
  });

  it('describes the item fields for the editor and leaves the photo out of the texts', () => {
    expect(sectionForm('testimonials')).toMatchObject({
      minItems: 1,
      maxItems: LIMITS.testimonials,
      item: [
        { path: ['text'], min: 1, max: LIMITS.text, multiline: true },
        { path: ['author'], min: 1, max: LIMITS.signature, multiline: false },
        { path: ['role'], min: 0, max: LIMITS.signature, multiline: false },
      ],
    });
  });

  it('moves and animates like a list of cards', () => {
    expect(ANIMATION_PARTS.testimonials).toEqual(['titulo', 'texto', 'itens']);
    expect(ITEM_MOTION.testimonials).toBe('full');
    expect(MOVABLE_PARTS.testimonials).toEqual(['titulo', 'texto']);
    expect(valid(section({ animation: presetAnimation('testimonials', 'divertido') }))).toBe(true);
  });

  it('collects the texts to translate with stable ids and never the photo key', () => {
    const site = siteSchema.parse({
      ...example,
      sections: [
        ...others,
        section({}, [item(1, { role: 'Dona da Padaria', photo: PHOTO }), item(2)]),
      ],
    });
    const ids = collectFields(site, []).map((field) => field.id);
    const mine = ids.filter((id) => id.startsWith('s.testimsec1.'));
    expect(mine).toEqual([
      's.testimsec1.c.title',
      's.testimsec1.i.quote00001.text',
      's.testimsec1.i.quote00001.author',
      's.testimsec1.i.quote00001.role',
      's.testimsec1.i.quote00002.text',
      's.testimsec1.i.quote00002.author',
    ]);
    expect(collectFields(site, []).some((field) => field.text.includes('sites/'))).toBe(false);
  });

  it('puts a translated testimonial in place and leaves the photo as it was', () => {
    const source = siteSchema.parse({
      ...example,
      sections: [...others, section({}, [item(1, { role: 'Owner', photo: PHOTO })])],
    });
    const fields = collectFields(source, []);
    const textOf = (id: string) => fields.find((field) => field.id === id)?.text ?? '';
    const ids = ['text', 'author', 'role'].map((key) => `s.testimsec1.i.quote00001.${key}`);
    const site = frenchOf(
      source,
      Object.fromEntries(
        ids.map((id) => [
          id,
          { text: `fr ${id}`, sourceHash: sourceHashOf(textOf(id)), status: 'translated' },
        ]),
      ),
    );
    const found = translatedSite(site, 'fr').sections.find(
      (entry) => entry.type === 'testimonials',
    );
    expect(found?.items[0]).toMatchObject({
      text: 'fr s.testimsec1.i.quote00001.text',
      author: 'fr s.testimsec1.i.quote00001.author',
      role: 'fr s.testimsec1.i.quote00001.role',
      photo: PHOTO,
    });
  });
});

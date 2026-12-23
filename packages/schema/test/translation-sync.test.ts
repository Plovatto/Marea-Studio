import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { migrate } from '../migrations/index.ts';
import {
  acceptAnswer,
  collectFields,
  fitLanguages,
  fitsLimits,
  jsonBytes,
  LIMITS,
  mergeTranslations,
  planTranslation,
  progressOf,
  siteSchema,
  sourceHashOf,
  syncEntries,
  translationBytes,
  translationTextRule,
  type Entries,
  type SourceField,
} from '../src/index.ts';

const base = siteSchema.parse(example);

const IMAGE = 'sites/site1/img/abcdefghij.webp';

const withApp = (terms: string[] = []) =>
  siteSchema.parse({
    ...base,
    i18n: { ...base.i18n, main: 'pt-BR', enabled: ['pt-BR'], overrides: {} },
    apps: {
      translation: {
        enabled: true,
        config: { languages: ['en', 'es'], switcher: 'top', doNotTranslate: terms },
      },
    },
    sections: base.sections.map((section) =>
      section.type === 'before_after'
        ? {
            ...section,
            content: { ...section.content, beforeImage: { key: IMAGE, alt: 'Foto antes' } },
          }
        : section,
    ),
  });

const site = withApp();

const field = (id: string, text: string, kind: 'line' | 'paragraph' = 'line'): SourceField => ({
  id,
  text,
  kind,
});

const entry = (
  text: string,
  source: string,
  status: 'translated' | 'manual' | 'stale' | 'reviewed',
) => ({
  text,
  sourceHash: sourceHashOf(source),
  status,
});

describe('translatable fields', () => {
  const fields = collectFields(site, []);
  const ids = fields.map((item) => item.id);
  const textOf = (id: string) => fields.find((item) => item.id === id)?.text;

  it('lists page, navigation, section, item and image texts under stable ids', () => {
    expect(textOf('meta.title')).toBe(site.meta.title);
    expect(textOf('meta.description')).toBe(site.meta.description);
    expect(textOf('nav.button.text')).toBe(site.nav.button.text);
    expect(textOf('nav.links.0.text')).toBe(site.nav.links[0]?.text);
    expect(textOf('s.hero000001.c.eyebrow')).toBe('Cerâmica autoral');
    expect(textOf('s.compare0001.c.beforeImage.alt')).toBe('Foto antes');
    const faq = site.sections.find((section) => section.type === 'faq');
    const question = faq?.items[0];
    expect(textOf(`s.faq0000001.i.${question?.id ?? ''}.answer`)).toBe(question?.answer);
    const plan = site.sections.find((section) => section.type === 'pricing')?.items[0];
    expect(textOf(`s.pricing0001.i.${plan?.id ?? ''}.button.text`)).toBe(plan?.button.text);
    expect(textOf(`s.pricing0001.i.${plan?.id ?? ''}.features.0`)).toBe(plan?.features[0]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(collectFields(site, [])).toEqual(fields);
  });

  it('keeps ids inside the stored field id format', () => {
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_.:-]{1,120}$/);
  });

  it('leaves out the brand name, link targets and a switched off announcement', () => {
    expect(ids).not.toContain('nav.brand');
    expect(ids.some((id) => id.includes('targetSectionId'))).toBe(false);
    expect(ids).not.toContain('nav.announcement.text');
  });

  it('includes the announcement text when it is on', () => {
    const on = {
      ...site,
      nav: {
        ...site.nav,
        announcement: { ...site.nav.announcement, on: true, text: 'Frete grátis' },
      },
    };
    expect(collectFields(on, []).find((item) => item.id === 'nav.announcement.text')?.text).toBe(
      'Frete grátis',
    );
  });

  it('skips a text that is exactly a do not translate term', () => {
    const hero = site.sections.find((section) => section.type === 'hero');
    const terms = [hero?.content.eyebrow ?? ''];
    expect(collectFields(site, terms).some((item) => item.id === 's.hero000001.c.eyebrow')).toBe(
      false,
    );
    expect(collectFields(site, terms)).toHaveLength(fields.length - 1);
  });

  it('marks single line and multi line texts', () => {
    expect(fields.find((item) => item.id === 'meta.title')?.kind).toBe('line');
    expect(fields.find((item) => item.id === 's.hero000001.c.subtitle')?.kind).toBe('paragraph');
  });
});

describe('source hash', () => {
  it('is 16 lowercase hex characters and depends on every character', () => {
    const first = sourceHashOf('Olá, mundo');
    expect(first).toMatch(/^[0-9a-f]{16}$/);
    expect(sourceHashOf('Olá, mundo')).toBe(first);
    expect(sourceHashOf('Olá, mundo!')).not.toBe(first);
    expect(sourceHashOf('')).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('plan', () => {
  const fields = [field('a', 'one'), field('b', 'two'), field('c', 'three')];

  it('sends every missing field', () => {
    expect(planTranslation(fields).send).toEqual(fields);
  });

  it('does not resend a field whose source did not change', () => {
    const entries = { a: entry('1', 'one', 'translated'), b: entry('2', 'two', 'translated') };
    expect(planTranslation(fields, entries).send).toEqual([field('c', 'three')]);
  });

  it('resends a machine translation whose source changed', () => {
    const entries = {
      a: entry('1', 'old', 'translated'),
      b: entry('2', 'two', 'translated'),
      c: entry('3', 'three', 'translated'),
    };
    expect(planTranslation(fields, entries).send).toEqual([field('a', 'one')]);
  });

  it.each(['manual', 'reviewed'] as const)(
    'never resends a %s field and marks it stale',
    (status) => {
      const entries = {
        a: entry('1', 'old', status),
        b: entry('2', 'two', 'translated'),
        c: entry('3', 'three', 'translated'),
      };
      const plan = planTranslation(fields, entries);
      expect(plan.send).toEqual([]);
      expect(plan.stale).toEqual(['a']);
    },
  );

  it('leaves a stale field alone and drops entries whose field is gone', () => {
    const entries = {
      a: entry('1', 'old', 'stale'),
      b: entry('2', 'two', 'translated'),
      c: entry('3', 'three', 'translated'),
      gone: entry('4', 'x', 'manual'),
    };
    const plan = planTranslation(fields, entries);
    expect(plan.send).toEqual([]);
    expect(plan.stale).toEqual([]);
    expect(plan.drop).toEqual(['gone']);
  });
});

describe('sync', () => {
  const fields = [field('a', 'one'), field('b', 'two')];
  const fresh = (id: string, text: string, source: string) => ({
    [id]: entry(text, source, 'translated'),
  });

  it('stores accepted translations whose source is still current', () => {
    const next = syncEntries(
      fields,
      {},
      { ...fresh('a', 'um', 'one'), ...fresh('b', 'dois', 'other') },
    );
    expect(next).toEqual({ a: entry('um', 'one', 'translated') });
  });

  it('never overwrites a manual or reviewed text, and marks it stale when the source changed', () => {
    const entries: Entries = {
      a: entry('meu', 'old', 'manual'),
      b: entry('certo', 'two', 'reviewed'),
    };
    const next = syncEntries(fields, entries, {
      ...fresh('a', 'auto', 'one'),
      ...fresh('b', 'auto', 'two'),
    });
    expect(next.a).toEqual({ ...entry('meu', 'old', 'manual'), status: 'stale' });
    expect(next.b).toEqual(entries.b);
  });

  it('replaces an outdated machine translation and drops removed fields', () => {
    const entries: Entries = {
      a: entry('velho', 'old', 'translated'),
      gone: entry('x', 'x', 'translated'),
    };
    const next = syncEntries(fields, entries, fresh('a', 'novo', 'one'));
    expect(next).toEqual({ a: entry('novo', 'one', 'translated') });
  });
});

describe('completeness', () => {
  const fields = [field('a', 'one'), field('b', 'two'), field('c', 'three'), field('d', 'four')];

  it('counts translated, manual and reviewed texts of the current source', () => {
    const entries: Entries = {
      a: entry('1', 'one', 'translated'),
      b: entry('2', 'two', 'manual'),
      c: entry('3', 'three', 'reviewed'),
      d: entry('4', 'four', 'translated'),
    };
    expect(progressOf(fields, entries)).toEqual({ done: 4, total: 4, complete: true });
  });

  it('does not count a stale text or a text of an older source', () => {
    const entries: Entries = {
      a: entry('1', 'one', 'translated'),
      b: entry('2', 'two', 'stale'),
      c: entry('3', 'old', 'translated'),
    };
    expect(progressOf(fields, entries)).toEqual({ done: 1, total: 4, complete: false });
  });

  it('is incomplete without any entry', () => {
    expect(progressOf(fields)).toEqual({ done: 0, total: 4, complete: false });
  });
});

describe('model answer', () => {
  const requested = [
    field('a', 'Olá, {name}!'),
    field('b', 'Fale com a Marea em https://marea.example/ajuda.'),
    field('c', 'Primeira linha\nSegunda linha', 'paragraph'),
  ];
  const good = {
    a: 'Hello, {name}!',
    b: 'Talk to Marea at https://marea.example/ajuda.',
    c: 'First line\nSecond line',
  };
  const run = (answer: unknown, terms: string[] = ['Marea']) =>
    acceptAnswer(requested, typeof answer === 'string' ? answer : JSON.stringify(answer), terms);

  it('accepts a complete answer and stamps the source hash', () => {
    const verdict = run(good);
    expect(verdict?.rejected).toEqual([]);
    expect(verdict?.accepted.a).toEqual({
      text: 'Hello, {name}!',
      sourceHash: sourceHashOf('Olá, {name}!'),
      status: 'translated',
    });
  });

  it('accepts an answer wrapped in a code fence', () => {
    expect(run('```json\n' + JSON.stringify(good) + '\n```')?.rejected).toEqual([]);
  });

  it('refuses the whole answer for text that is not JSON, not an object or has extra keys', () => {
    expect(run('Here you go')).toBeUndefined();
    expect(run('[]')).toBeUndefined();
    expect(run({ ...good, extra: 'x' })).toBeUndefined();
  });

  it('leaves a missing field pending', () => {
    expect(run({ a: good.a, c: good.c })?.rejected).toEqual(['b']);
  });

  it('rejects a value that is not a string, is empty or has a forbidden character', () => {
    expect(run({ ...good, a: 3 })?.rejected).toEqual(['a']);
    expect(run({ ...good, a: '   ' })?.rejected).toEqual(['a']);
    expect(run({ ...good, a: 'Hello {name}\u0000' })?.rejected).toEqual(['a']);
  });

  it('rejects a line with a line break and keeps the line breaks of a paragraph', () => {
    expect(run({ ...good, a: 'Hello,\n{name}!' })?.rejected).toEqual(['a']);
    expect(run(good)?.accepted.c?.text).toBe('First line\nSecond line');
  });

  it('rejects new HTML markup but allows markup the source already had', () => {
    expect(run({ ...good, a: 'Hello, <b>{name}</b>!' })?.rejected).toEqual(['a']);
    expect(run({ ...good, a: '<script>alert(1)</script> {name}' })?.rejected).toEqual(['a']);
    const withTag = [field('t', 'Use <b> for bold')];
    expect(
      acceptAnswer(withTag, JSON.stringify({ t: 'Usa <b> para negrito' }), [])?.rejected,
    ).toEqual([]);
  });

  it('rejects a lost placeholder, URL or do not translate term', () => {
    expect(run({ ...good, a: 'Hello, friend!' })?.rejected).toEqual(['a']);
    expect(run({ ...good, b: 'Talk to Marea at the help page.' })?.rejected).toEqual(['b']);
    expect(run({ ...good, b: 'Talk to us at https://marea.example/ajuda.' })?.rejected).toEqual([
      'b',
    ]);
  });

  it('keeps e-mail addresses and phone numbers verbatim', () => {
    const contact = [field('m', 'Escreva para oi@marea.example ou ligue +55 41 99999-0000')];
    const answer = (text: string) => acceptAnswer(contact, JSON.stringify({ m: text }), []);
    expect(answer('Write to oi@marea.example or call +55 41 99999-0000')?.rejected).toEqual([]);
    expect(answer('Write to us or call +55 41 99999-0000')?.rejected).toEqual(['m']);
    expect(answer('Write to oi@marea.example or call us')?.rejected).toEqual(['m']);
  });

  it('rejects a text longer than the translation limit', () => {
    const long = [field('p', 'Texto', 'paragraph')];
    const limit = LIMITS.translationText;
    expect(acceptAnswer(long, JSON.stringify({ p: 'a'.repeat(limit) }), [])?.rejected).toEqual([]);
    expect(acceptAnswer(long, JSON.stringify({ p: 'a'.repeat(limit + 1) }), [])?.rejected).toEqual([
      'p',
    ]);
  });
});

describe('text maximum per kind', () => {
  it('allows a line up to the text maximum and a paragraph up to the translation maximum', () => {
    const line = [field('l', 'Titulo', 'line')];
    const ask = (text: string) => acceptAnswer(line, JSON.stringify({ l: text }), [])?.rejected;

    expect(ask('a'.repeat(LIMITS.text))).toEqual([]);
    expect(ask('a'.repeat(LIMITS.text + 1))).toEqual(['l']);
    expect(
      translationTextRule('paragraph').safeParse('a'.repeat(LIMITS.translationText)).success,
    ).toBe(true);
    expect(translationTextRule('line').safeParse('a\nb').success).toBe(false);
  });
});

describe('size limits', () => {
  const entries = (count: number, length: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `f${String(index)}`,
        { text: 'a'.repeat(length), sourceHash: sourceHashOf('x'), status: 'translated' as const },
      ]),
    );

  it('counts the translations inside the one draft row', () => {
    const translated = { ...site, translations: { en: entries(3, 100) } };
    expect(translationBytes(translated)).toBeGreaterThan(300);
    expect(translationBytes(site)).toBe(0);
    expect(fitsLimits(translated)).toBe(true);
  });

  it('accepts translations inside their cap and inside the row', () => {
    const translated = { ...site, translations: { en: entries(100, 1000) } };
    expect(fitsLimits(translated)).toBe(true);
    expect(migrate(translated).translations?.en).toBeDefined();
  });

  it('refuses translations above their own cap', () => {
    const translated = { ...site, translations: { en: entries(100, LIMITS.translationText) } };
    expect(translationBytes(translated)).toBeGreaterThan(LIMITS.translationBytes);
    expect(jsonBytes(translated)).toBeLessThan(LIMITS.siteBytes);
    expect(fitsLimits(translated)).toBe(false);
    expect(() => migrate(translated)).toThrow('TOO_LARGE');
  });

  it('refuses a site whose translations push the row past the row cap', () => {
    const translated = {
      ...site,
      translations: { en: entries(120, 1900), es: entries(120, 1900) },
    };
    expect(translationBytes(translated)).toBeGreaterThan(LIMITS.translationBytes);
    expect(jsonBytes(translated)).toBeGreaterThan(LIMITS.siteBytes);
    expect(() => migrate(translated)).toThrow('TOO_LARGE');
  });

  it('still refuses a site above the site cap', () => {
    const padded = { ...site, meta: { ...site.meta, pad: 'a'.repeat(LIMITS.siteBytes) } };
    expect(fitsLimits(padded)).toBe(false);
    const huge = { ...site, pad: 'a'.repeat(LIMITS.siteBytes + LIMITS.translationBytes) };
    expect(() => migrate(huge)).toThrow('TOO_LARGE');
  });
});

describe('merge into the draft', () => {
  const stored = { en: { 'meta.title': entry('Old', 'Older title', 'translated') } };
  const seeded = siteSchema.parse({ ...site, translations: stored });
  const huge = (text: string) => ({ 'meta.title': entry(text, site.meta.title, 'translated') });

  it('keeps each language that fits and leaves the one that overflows with its old entries', () => {
    const merged = mergeTranslations(seeded, {
      en: huge('a'.repeat(LIMITS.translationBytes)),
      es: huge('Hola'),
    });

    expect(merged.skipped).toEqual(['en']);
    expect(merged.site.translations?.en).toEqual(stored.en);
    expect(merged.site.translations?.es?.['meta.title']?.text).toBe('Hola');
    expect(fitsLimits(merged.site)).toBe(true);
  });

  it('merges every language when all of them fit', () => {
    const merged = mergeTranslations(seeded, { en: huge('Hi'), es: huge('Hola') });

    expect(merged.skipped).toEqual([]);
    expect(merged.site.translations?.en?.['meta.title']?.text).toBe('Hi');
  });

  it('does nothing when the app is off', () => {
    const off = { ...site, apps: {} };
    expect(mergeTranslations(off, { en: huge('Hi') })).toEqual({ site: off, skipped: [] });
  });

  it('puts translations before the custom styles, as the schema does', () => {
    const merged = mergeTranslations(site, { en: huge('Hi') });
    const keys = Object.keys(merged.site);
    expect(keys.indexOf('translations')).toBe(keys.indexOf('customStyles') - 1);
    expect(JSON.stringify(siteSchema.parse(merged.site))).toBe(JSON.stringify(merged.site));
  });
});

describe('fitting languages before they are sent', () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => field(`f${String(index)}`, 'a'.repeat(2000)));

  it('refuses every language when the site has more fields than the store allows', () => {
    const jobs = [{ language: 'en' as const, fields: many(1) }];
    expect(fitLanguages(site, jobs, LIMITS.translationFields + 1)).toEqual({
      fit: [],
      tooLarge: ['en'],
    });
  });

  it('keeps the languages that fit together and drops the one that would overflow', () => {
    const jobs = [
      { language: 'en' as const, fields: many(30) },
      { language: 'es' as const, fields: many(30) },
    ];
    const { fit, tooLarge } = fitLanguages(site, jobs, 60);
    expect(fit.map((job) => job.language)).toEqual(['en']);
    expect(tooLarge).toEqual(['es']);
  });

  it('estimates wide scripts as larger', () => {
    const jobs = [{ language: 'ja' as const, fields: many(30) }];
    expect(fitLanguages(site, jobs, 30).tooLarge).toEqual(['ja']);
    expect(
      fitLanguages(site, [{ language: 'en' as const, fields: many(30) }], 30).tooLarge,
    ).toEqual([]);
  });

  it('counts a text it replaces only once', () => {
    const replaced = siteSchema.parse({
      ...site,
      translations: {
        en: Object.fromEntries(
          many(30).map((item) => [item.id, entry(item.text, item.text, 'translated')]),
        ),
      },
    });
    const jobs = [{ language: 'en' as const, fields: many(30) }];
    expect(fitLanguages(replaced, jobs, 30).tooLarge).toEqual([]);
  });
});

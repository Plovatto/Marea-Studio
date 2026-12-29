import { describe, expect, it } from 'vitest';
import { defineCatalog, type Catalog, type Message } from '../src/catalog';
import { checkCatalog } from '../src/check';
import { formatDuration } from '../src/duration';
import { requiredCategories } from '../src/plural';
import { createTranslator } from '../src/translator';

const plural = defineCatalog({
  locales: ['pt-BR', 'en', 'pl', 'ja'],
  messages: {
    'pt-BR': {
      left: { by: 'count', one: '{count} item', other: '{count} itens' },
      plain: 'Oi',
    },
    en: {
      left: { by: 'count', one: '{count} item', other: '{count} items' },
      plain: 'Hi',
    },
    pl: {
      left: {
        by: 'count',
        one: '{count} element',
        few: '{count} elementy',
        many: '{count} elementów',
        other: '{count} elementów',
      },
      plain: 'Cześć',
    },
    ja: { left: { by: 'count', other: '{count} 件' }, plain: 'やあ' },
  },
});

const t = createTranslator(plural);

describe('plural categories used by integer counts', () => {
  it.each([
    ['en', ['one', 'other']],
    ['pt-BR', ['one', 'other']],
    ['fr', ['one', 'other']],
    ['pl', ['one', 'few', 'many', 'other']],
    ['ja', ['other']],
    ['ko', ['other']],
    ['zh-Hans', ['other']],
  ] as const)('%s', (locale, expected) => {
    expect(requiredCategories(locale)).toEqual(expected);
  });
});

describe('plural messages', () => {
  it.each([
    [0, '0 items'],
    [1, '1 item'],
    [2, '2 items'],
    [5, '5 items'],
    [11, '11 items'],
    [21, '21 items'],
    [22, '22 items'],
  ])('English with %i', (count, expected) => {
    expect(t('en', 'left', { count })).toBe(expected);
  });

  it.each([
    [0, '0 elementów'],
    [1, '1 element'],
    [2, '2 elementy'],
    [5, '5 elementów'],
    [11, '11 elementów'],
    [21, '21 elementów'],
    [22, '22 elementy'],
  ])('Polish with %i', (count, expected) => {
    expect(t('pl', 'left', { count })).toBe(expected);
  });

  it.each([0, 1, 2, 5, 11, 21, 22])('Japanese with %i has one form', (count) => {
    expect(t('ja', 'left', { count })).toBe(`${String(count)} 件`);
  });

  it('keeps plain messages working', () => {
    expect(t('pl', 'plain')).toBe('Cześć');
  });

  it('reads the number from a numeric string', () => {
    expect(t('en', 'left', { count: '1' })).toBe('1 item');
  });

  it('uses the other form when the number is missing or not a number', () => {
    expect(t('en', 'left', { count: 'many' })).toBe('many items');
    expect(t('pt-BR', 'left', { count: 'muitos' })).toBe('muitos itens');
  });
});

describe('formatDuration', () => {
  it.each([
    ['en', 'day', 1, '1 day'],
    ['en', 'day', 7, '7 days'],
    ['pt-BR', 'hour', 48, '48 horas'],
    ['pl', 'day', 1, '1 dzień'],
    ['pl', 'second', 5, '5 sekund'],
  ] as const)('%s %s %i', (locale, unit, amount, expected) => {
    expect(formatDuration(locale, unit, amount)).toBe(expected);
  });
});

function withEnglish(left: Message): Catalog {
  return {
    locales: ['pt-BR', 'en'],
    messages: {
      'pt-BR': { left: { by: 'count', one: '{count} item', other: '{count} itens' } },
      en: { left },
    },
  };
}

describe('checkCatalog with plural messages', () => {
  it('accepts the complete catalog', () => {
    expect(checkCatalog(plural)).toEqual([]);
  });

  it('fails a missing form', () => {
    expect(checkCatalog(withEnglish({ by: 'count', other: '{count} items' }))).toEqual([
      'en: missing form "one" in "left"',
    ]);
  });

  it('fails a form the language never uses', () => {
    expect(
      checkCatalog(
        withEnglish({ by: 'count', one: '{count} item', few: '{count} x', other: '{count} items' }),
      ),
    ).toEqual(['en: unused form "few" in "left"']);
  });

  it('fails Polish without its few and many forms', () => {
    const catalog: Catalog = {
      locales: ['pt-BR', 'pl'],
      messages: {
        'pt-BR': { left: { by: 'count', one: '{count} item', other: '{count} itens' } },
        pl: { left: { by: 'count', one: '{count} element', other: '{count} elementów' } },
      },
    };
    expect(checkCatalog(catalog)).toEqual([
      'pl: missing form "few" in "left"',
      'pl: missing form "many" in "left"',
    ]);
  });

  it('fails a form whose placeholders differ', () => {
    expect(
      checkCatalog(withEnglish({ by: 'count', one: '{total} item', other: '{count} items' })),
    ).toEqual(['en: placeholders differ in "left" form "one"']);
  });

  it('fails a blank form', () => {
    expect(checkCatalog(withEnglish({ by: 'count', one: '  ', other: '{count} items' }))).toEqual([
      'en: blank form "one" in "left"',
    ]);
  });

  it('fails a different plural variable', () => {
    expect(
      checkCatalog(withEnglish({ by: 'total', one: '{count} item', other: '{count} items' })),
    ).toEqual(['en: plural variable differs in "left"']);
  });

  it('fails a plural message translated as plain text', () => {
    expect(checkCatalog(withEnglish('{count} items'))).toEqual([
      'en: message kind differs in "left"',
    ]);
  });

  it('fails a reference whose variable is not in its text', () => {
    const catalog: Catalog = {
      locales: ['pt-BR'],
      messages: { 'pt-BR': { left: { by: 'count', one: 'um', other: 'vários' } } },
    };
    expect(checkCatalog(catalog)).toEqual(['pt-BR: plural variable "count" is not used in "left"']);
  });
});

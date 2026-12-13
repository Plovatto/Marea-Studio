import { describe, expect, it } from 'vitest';
import { localeFromHeader } from '../src/index.ts';

describe('locale from Accept-Language', () => {
  it.each([
    [null, 'en'],
    ['', 'en'],
    ['sv', 'en'],
    ['ja', 'ja'],
    ['ko-KR', 'ko'],
    ['zh-TW,zh;q=0.9', 'zh-Hans'],
    ['es-MX', 'es'],
    ['nl-BE', 'nl'],
    ['pl', 'pl'],
    ['tr-TR', 'tr'],
    ['pt-PT,pt;q=0.9', 'pt-BR'],
    ['en-US,en;q=0.9', 'en'],
    ['sv, de;q=0.8', 'de'],
    ['fr;q=0.1, it;q=0.9', 'it'],
    ['es;q=0, fr', 'fr'],
  ])('reads %s as %s', (header, locale) => {
    expect(localeFromHeader(header)).toBe(locale);
  });
});

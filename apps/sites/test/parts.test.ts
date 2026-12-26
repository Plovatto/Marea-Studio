import { describe, expect, it } from 'vitest';
import { partLinks, parsePartFiles } from '../app/page/parts.ts';
import example from '../../../packages/schema/examples/basic-site.json';
import { siteSchema } from '@marea/schema';

const site = siteSchema.parse(example);
const hasDeck = site.sections.some((section) => section.type === 'card_stack');

describe('part files of a build', () => {
  it('reads the list the build writes', () => {
    const files = parsePartFiles(
      'card-deck=card-deck-AAAAAAAA.js,use-x-BBBBBBBB.js;carousel=carousel-CCCCCCCC.js',
    );

    expect(files.get('card-deck')).toEqual(['card-deck-AAAAAAAA.js', 'use-x-BBBBBBBB.js']);
    expect(files.get('carousel')).toEqual(['carousel-CCCCCCCC.js']);
  });

  it.each([['SITE_PARTS_PLACEHOLDER'], [''], [';;'], ['name='], ['=file.js']])(
    'reads %j as no parts',
    (raw) => {
      expect(parsePartFiles(raw).size).toBe(0);
    },
  );
});

describe('module preload links', () => {
  const files = parsePartFiles(
    'card-deck=card-deck-AAAAAAAA.js,use-x-BBBBBBBB.js;prize-wheel=prize-wheel-DDDDDDDD.js',
  );

  it('preloads each part the page needs with the files it imports, once', () => {
    expect(hasDeck).toBe(true);

    const links = partLinks(
      { apps: {}, sections: site.sections.filter((s) => s.type === 'card_stack') },
      '/assets/',
      files,
    );

    expect(links).toBe(
      '<link rel="modulepreload" href="/assets/card-deck-AAAAAAAA.js"><link rel="modulepreload" href="/assets/use-x-BBBBBBBB.js">',
    );
  });

  it('writes nothing for a page that needs no part, or a part the build has no file for', () => {
    expect(partLinks({ apps: {}, sections: [] }, '/assets/', files)).toBe('');
    expect(
      partLinks(
        { apps: {}, sections: site.sections.filter((s) => s.type === 'carousel') },
        '/assets/',
        files,
      ),
    ).toBe('');
  });

  it('escapes the address', () => {
    const links = partLinks(
      { apps: {}, sections: site.sections.filter((s) => s.type === 'card_stack') },
      '/a"b/',
      files,
    );

    expect(links).toContain('href="/a&quot;b/card-deck-AAAAAAAA.js"');
  });
});

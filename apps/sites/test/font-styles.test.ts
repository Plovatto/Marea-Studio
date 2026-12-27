import { siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { fontLinks, parseFontFiles } from '../app/page/font-styles.ts';

const siteWith = (fontHeading: string, fontBody: string) => {
  const site = siteSchema.parse(example);
  return { ...site, theme: { ...site.theme, fontHeading, fontBody } };
};

const files = parseFontFiles(
  'Inter=assets/font-inter-AAAAAAAA.css;Playfair Display=assets/font-playfair-display-BBBBBBBB.css',
);

describe('font files of a build', () => {
  it('reads the list the build writes', () => {
    expect(files.get('Inter')).toBe('/assets/font-inter-AAAAAAAA.css');
    expect(files.get('Playfair Display')).toBe('/assets/font-playfair-display-BBBBBBBB.css');
  });

  it.each([['FONT_STYLES_PLACEHOLDER'], [''], [';;'], ['Inter='], ['=a.css'], ['Inter=a.js']])(
    'reads %j as no fonts',
    (raw) => {
      expect(parseFontFiles(raw).size).toBe(0);
    },
  );
});

describe('font links of a page', () => {
  it('links one static file per chosen family and no Worker route', () => {
    const html = fontLinks(siteWith('Playfair Display', 'Inter'), files);

    expect(html).toContain(
      '<link rel="stylesheet" href="/assets/font-playfair-display-BBBBBBBB.css">',
    );
    expect(html).toContain('<link rel="stylesheet" href="/assets/font-inter-AAAAAAAA.css">');
    expect(html).not.toContain('_fonts.css');
    expect(html.match(/rel="stylesheet"/g)).toHaveLength(2);
  });

  it('links a repeated choice once', () => {
    expect(fontLinks(siteWith('Inter', 'Inter'), files).match(/rel="stylesheet"/g)).toHaveLength(1);
  });

  it('skips a family the build has no file for', () => {
    const html = fontLinks(siteWith('Lora', 'Inter'), files);

    expect(html.match(/rel="stylesheet"/g)).toHaveLength(1);
    expect(html).not.toContain('<style>');
  });

  it('preloads the body font file', () => {
    expect(fontLinks(siteWith('Lora', 'Inter'), files)).toMatch(
      /<link rel="preload" href="[^"]*inter-latin-[^"]*\.woff2[^"]*" as="font"/,
    );
  });

  it('writes the declarations inline when there is no build', () => {
    const html = fontLinks(siteWith('Lora', 'Inter'), new Map());

    expect(html).toContain("<style>@font-face{font-family:'Lora'");
    expect(html).toContain("font-family:'Inter'");
    expect(html).not.toContain('rel="stylesheet"');
  });
});

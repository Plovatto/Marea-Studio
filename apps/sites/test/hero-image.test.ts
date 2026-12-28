import { siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { sitePage } from '../app/page/documents.ts';
import { heroImageLink } from '../app/page/hero-image.ts';

const KEY = 'sites/abc-123/img/abcdefghij.jpg';
const PHOTO = { type: 'imagem', imageKey: KEY, effect: 'parada', overlay: 0 };
const PRELOAD = '<link rel="preload" as="image" href="/_img/abcdefghij.jpg" fetchpriority="high">';

const withBackgrounds = (backgrounds: readonly unknown[], hidden: readonly boolean[] = []) => ({
  ...example,
  sections: example.sections.map((section, index) => ({
    ...section,
    hidden: hidden[index] ?? section.hidden,
    background: backgrounds[index] ?? section.background,
  })),
});

const html = (site: unknown) => sitePage(JSON.stringify(site), 'loja.plovatto.dev');

describe('hero photo preload', () => {
  it('preloads the photo of the first section once, before the page script', () => {
    const page = html(withBackgrounds([PHOTO]));

    expect(page.split(PRELOAD)).toHaveLength(2);
    expect(page.indexOf(PRELOAD)).toBeLessThan(page.indexOf('<script type="module"'));
    expect(page.indexOf(PRELOAD)).toBeGreaterThan(page.indexOf('</title>'));
  });

  it('adds nothing when the first section has no photo', () => {
    expect(html(example)).not.toContain('rel="preload" as="image"');
  });

  it('adds nothing for a photo on a later section', () => {
    expect(html(withBackgrounds([undefined, PHOTO]))).not.toContain('rel="preload" as="image"');
  });

  it('follows the first visible section, never a hidden one', () => {
    const page = html(withBackgrounds([PHOTO], [true]));

    expect(page).not.toContain(PRELOAD);
  });

  it('preloads the photo of the first visible section when the first is hidden', () => {
    const other = { ...PHOTO, imageKey: 'sites/abc-123/img/klmnopqrst.png' };
    const page = html(withBackgrounds([PHOTO, other], [true]));

    expect(page).toContain('href="/_img/klmnopqrst.png"');
    expect(page).not.toContain(PRELOAD);
  });

  it('writes only the file name under the image route', () => {
    const site = siteSchema.parse(withBackgrounds([PHOTO]));

    expect(heroImageLink(site)).toBe(PRELOAD);
    expect(heroImageLink({ sections: [] })).toBe('');
  });
});

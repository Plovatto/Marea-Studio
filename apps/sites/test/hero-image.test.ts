import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { sitePage, translatedPage } from '../app/page/documents.ts';
import { heroImageLink } from '../app/page/hero-image.ts';

const PHOTO = {
  type: 'imagem',
  imageKey: 'sites/abc-123/img/abcdefghij.jpg',
  effect: 'parada',
  overlay: 0,
};
const OTHER = { ...PHOTO, imageKey: 'sites/abc-123/img/klmnopqrst.png' };
const ON_PC =
  '<link rel="preload" as="image" href="/_img/abcdefghij.jpg" media="(width >= 600px)" fetchpriority="high">';
const PRELOAD = ON_PC;
const SAME_ON_PHONE =
  '<link rel="preload" as="image" href="/_img/s/abcdefghij.jpg" media="(width < 600px)" fetchpriority="high">';
const ON_PHONE =
  '<link rel="preload" as="image" href="/_img/s/klmnopqrst.png" media="(width < 600px)" fetchpriority="high">';
const ANY_PRELOAD = 'rel="preload" as="image"';

interface Change {
  background?: unknown;
  hidden?: boolean;
  showOn?: string;
}

const withChanges = (changes: readonly Change[]) => ({
  ...example,
  sections: example.sections.map((section, index) => ({ ...section, ...changes[index] })),
});

const html = (site: unknown) => sitePage(JSON.stringify(site), 'loja.plovatto.dev');

const translated = (site: unknown) =>
  translatedPage(JSON.stringify({ ...(site as object), apps: {} }), 'loja.plovatto.dev', {
    main: 'pt-BR',
    position: 'top',
    public: ['en'],
  });

describe('hero photo preload', () => {
  it('preloads the photo of the first section once, before the page script', () => {
    const page = html(withChanges([{ background: PHOTO }]));

    expect(page.split(PRELOAD)).toHaveLength(2);
    expect(page.indexOf(PRELOAD)).toBeLessThan(page.indexOf('<script type="module"'));
    expect(page.indexOf(PRELOAD)).toBeGreaterThan(page.indexOf('</title>'));
  });

  it('adds nothing when the first section has no photo', () => {
    expect(html(example)).not.toContain(ANY_PRELOAD);
  });

  it('adds nothing for a photo on a later section', () => {
    expect(html(withChanges([{}, { background: PHOTO }]))).not.toContain(ANY_PRELOAD);
  });

  it('never preloads the photo of a hidden section', () => {
    expect(html(withChanges([{ background: PHOTO, hidden: true }]))).not.toContain(ANY_PRELOAD);
  });

  it('preloads the photo of the first visible section when the first is hidden', () => {
    const page = html(withChanges([{ background: PHOTO, hidden: true }, { background: OTHER }]));

    expect(page).toContain('href="/_img/klmnopqrst.png"');
    expect(page).toContain('href="/_img/s/klmnopqrst.png"');
    expect(page).not.toContain('abcdefghij');
  });

  it('writes the full photo for wide screens and the small one for phones when both show the same section', () => {
    const page = html(withChanges([{ background: PHOTO, showOn: 'todos' }]));

    expect(page.split(ANY_PRELOAD)).toHaveLength(3);
    expect(page).toContain(ON_PC);
    expect(page).toContain(SAME_ON_PHONE);
  });

  it('limits the photo of a first section shown only on computers to wide screens', () => {
    const page = html(withChanges([{ background: PHOTO, showOn: 'pc' }]));

    expect(page).toContain(ON_PC);
    expect(page.split(ANY_PRELOAD)).toHaveLength(2);
  });

  it('limits the photo of a first section shown only on phones to narrow screens', () => {
    const page = html(withChanges([{ background: OTHER, showOn: 'cel' }]));

    expect(page).toContain(ON_PHONE);
    expect(page.split(ANY_PRELOAD)).toHaveLength(2);
  });

  it('writes one link per device when each shows its own first section', () => {
    const page = html(
      withChanges([
        { background: PHOTO, showOn: 'pc' },
        { background: OTHER, showOn: 'cel' },
      ]),
    );

    expect(page).toContain(ON_PC);
    expect(page).toContain(ON_PHONE);
  });

  it('adds nothing for a key that is not an uploaded image', () => {
    const hostile = [
      '"><script>alert(1)</script>',
      'https://evil.example/a.png',
      '../x.jpg',
      7,
      null,
    ];

    for (const imageKey of hostile) {
      const site = withChanges([{ background: { ...PHOTO, imageKey } }]);
      expect(heroImageLink(site as never)).toBe('');
      expect(translated(site)).not.toContain(ANY_PRELOAD);
    }
  });

  it('preloads a public image from the image domain for both screens', () => {
    const origin = 'https://img.plovatto.dev';
    const key = 'sites/abc-123/pub/0123456789abcdef01234567.webp';
    const site = withChanges([{ background: { ...PHOTO, imageKey: key } }]);

    const links = heroImageLink(site as never, origin);

    expect(links).toContain(`href="${origin}/${key}" media="(width >= 600px)"`);
    expect(links).toContain(`href="${origin}/${key}" media="(width < 600px)"`);
  });

  it('preloads on a language page too', () => {
    expect(translated(withChanges([{ background: PHOTO }]))).toContain(PRELOAD);
  });

  it('gives nothing for a page without sections', () => {
    expect(heroImageLink({ sections: [] })).toBe('');
  });
});

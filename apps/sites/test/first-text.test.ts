import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { sitePage, translatedPage } from '../app/page/documents.ts';
import { firstText } from '../app/page/first-text.ts';
import { largeSite } from './large-site.ts';

const HOSTILE = '<script>x()</script> & "quoted" \'single\' \u{1F30A}';
const ESCAPED =
  '&lt;script&gt;x()&lt;/script&gt; &amp; &quot;quoted&quot; &#39;single&#39; \u{1F30A}';

const withHero = (changes: Record<string, unknown>, content: Record<string, unknown> = {}) => ({
  ...example,
  sections: example.sections.map((section, index) =>
    index === 0 ? { ...section, ...changes, content: { ...section.content, ...content } } : section,
  ),
});

const rootOf = (html: string) =>
  html.slice(
    html.indexOf('<div id="root"'),
    html.indexOf('<script type="application/json" id="site-data"'),
  );

describe('first paint text', () => {
  it('puts the hero title and lead inside the root, escaped', () => {
    const html = sitePage(
      JSON.stringify(withHero({}, { title: HOSTILE, subtitle: HOSTILE })),
      'loja.plovatto.dev',
    );
    const root = rootOf(html);

    expect(root).toContain(`<h1 class="mb-title">${ESCAPED}</h1>`);
    expect(root).toContain(`<p class="mb-lead">${ESCAPED}</p>`);
    expect(root).not.toContain('<script');
    expect(root.indexOf('<h1')).toBeGreaterThan(root.indexOf('id="root"'));
  });

  it('paints the page and section colors from one style element, never an inline style', () => {
    const root = rootOf(sitePage(JSON.stringify(example), 'loja.plovatto.dev'));

    expect(root.match(/<style data-first-paint>/gu)).toHaveLength(1);
    expect(root).toContain('[data-first-paint="site"]{');
    expect(root).toContain('--mb-accent:');
    expect(root).toContain('--mb-fg:');
    expect(root).not.toContain(' style="');
    expect(root).toContain('data-type="hero"');
    expect(root).toContain('data-align="center"');
    expect(root).toContain(example.sections[0]?.content.title);
  });

  it('wraps the text like the page does, inner, hero and stack', () => {
    const root = rootOf(sitePage(JSON.stringify(example), 'loja.plovatto.dev'));

    expect(root).toMatch(
      /<div class="mb-site"[^>]*><section class="mb-section"[^>]*><div class="mb-inner"><div class="mb-hero"><div class="mb-stack">.*<h1 class="mb-title">/u,
    );
  });

  it('writes only checked values into the style element', () => {
    const base = withHero({}) as never as Parameters<typeof firstText>[0];
    const html = firstText({
      ...base,
      theme: { ...base.theme, accent: 'red;}</style><script>x()</script>' },
    });
    const css = /<style data-first-paint>(.*?)<\/style>/su.exec(html)?.[1] ?? '';

    expect(css).not.toContain('<');
    expect(css).not.toContain('script');
    expect(css).not.toContain('red;}');
  });

  it('shows the eyebrow when there is one, and escapes it', () => {
    const html = firstText(withHero({}, { eyebrow: HOSTILE }) as never);

    expect(html).toContain(`<span class="mb-eyebrow">${ESCAPED}</span>`);
    expect(firstText(withHero({ hide: { selo: true } }, { eyebrow: 'x' }) as never)).not.toContain(
      'mb-eyebrow',
    );
  });

  it('keeps the top padding and nav attributes the page uses', () => {
    const html = firstText(withHero({}) as never);

    expect(html).toContain('data-lead-pc="true"');
    expect(html).toContain('data-lead-cel="true"');
    expect(html).toContain('data-nav-size="');
    expect(html).toContain('data-title-case="');
  });

  it('is left out when a text is moved or the hero enters with motion', () => {
    expect(firstText(withHero({ offsets: { titulo: { x: 8, y: 0 } } }) as never)).toBe('');
    const rise = { entrance: 'surgir', duration: 700, delay: 0, easing: 'suave', loop: 'nenhuma' };
    expect(firstText(withHero({ animation: { titulo: rise } }) as never)).toBe('');
  });

  it('leaves it out when the first visible section is not a hero', () => {
    const [hero, ...rest] = example.sections;
    const site = { ...example, sections: [...rest, hero] };

    expect(firstText(site as never)).toBe('');
    expect(rootOf(sitePage(JSON.stringify(site), 'loja.plovatto.dev'))).toContain('data-mare="');
    expect(rootOf(sitePage(JSON.stringify(site), 'loja.plovatto.dev'))).not.toContain('mb-title');
  });

  it('skips a hidden hero and uses no text the owner hid', () => {
    const hiddenHero = withHero({ hidden: true });
    expect(rootOf(sitePage(JSON.stringify(hiddenHero), 'loja.plovatto.dev'))).not.toContain(
      'mb-title',
    );

    const hiddenParts = withHero({ hide: { titulo: true, texto: true } });
    expect(firstText(hiddenParts as never)).toBe('');

    const noLead = firstText(withHero({ hide: { texto: true } }) as never);
    expect(noLead).toContain('mb-title');
    expect(noLead).not.toContain('mb-lead');
  });

  it('keeps empty text out', () => {
    expect(firstText(withHero({}, { title: '', subtitle: '' }) as never)).toBe('');
    expect(firstText(withHero({}, { title: '' }) as never)).not.toContain('<h1');
  });

  it('keeps the device the hero shows on', () => {
    expect(firstText(withHero({ showOn: 'pc' }) as never)).toContain('data-show="pc"');
  });

  it('also serves it on a language page', () => {
    const html = translatedPage(
      JSON.stringify({ ...withHero({}, { title: HOSTILE }), apps: {} }),
      'loja.plovatto.dev',
      { main: 'pt-BR', position: 'top', public: ['en'] },
    );

    expect(rootOf(html)).toContain(ESCAPED);
  });

  it('adds a bounded amount of markup however hostile and long the text is', () => {
    const base = withHero({}, { title: '&'.repeat(120), subtitle: '&'.repeat(600) });
    const added = firstText(base as never).length;
    const escapedText = (120 + 600) * '&amp;'.length;

    expect(added).toBeGreaterThan(escapedText);
    expect(added).toBeLessThan(escapedText + 4096);
    expect(firstText(largeSite() as never).match(/<h1/gu)?.length ?? 0).toBeLessThanOrEqual(1);
  });
});

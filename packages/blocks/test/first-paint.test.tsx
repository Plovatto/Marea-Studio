import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { firstPaintOf } from '../src/first-paint.ts';
import { renderSite } from '../src/index.ts';
import { cta, hero, site } from './fixtures.ts';

const withSections = (sections: (typeof site)['sections']) => ({ ...site, sections });

const attributesOf = (data: Record<string, string | undefined>) =>
  Object.entries(data).flatMap(([name, value]) =>
    value === undefined ? [] : [` ${name}="${value}"`],
  );

describe('first paint', () => {
  it('describes the first visible hero with the page and section colors', () => {
    const paint = firstPaintOf(withSections([hero, cta]));

    expect(paint?.title).toBe(hero.content.title);
    expect(paint?.lead).toBe(hero.content.subtitle);
    expect(paint?.section['data-type']).toBe('hero');
    expect(paint?.siteStyle['--mb-accent']).toBeTypeOf('string');
    expect(paint?.sectionStyle['--mb-fg']).toBeTypeOf('string');
  });

  it('carries the same layout attributes and wrapper chain the page draws', () => {
    const paint = firstPaintOf(withSections([hero, cta]));
    const page = renderToStaticMarkup(renderSite(withSections([hero, cta]), 'pt-BR'));

    if (paint === undefined) throw new Error('the first hero has no first paint');
    for (const attribute of [...attributesOf(paint.site), ...attributesOf(paint.section)]) {
      expect(page).toContain(attribute);
    }
    expect(page).toContain('<div class="mb-inner"><div class="mb-hero"><div class="mb-stack">');
    expect(page).toContain(`<h1 class="mb-title">${hero.content.title ?? ''}</h1>`);
  });

  it('is absent when the first visible section is not a hero or the hero is hidden', () => {
    expect(firstPaintOf(withSections([cta, hero]))).toBeUndefined();
    expect(firstPaintOf(withSections([{ ...hero, hidden: true }, cta]))).toBeUndefined();
    expect(firstPaintOf(withSections([{ ...hero, hidden: true }, hero]))?.title).toBe(
      hero.content.title,
    );
  });

  it('is absent when the owner hid both texts or left them empty', () => {
    const hidden = { ...hero, hide: { ...hero.hide, titulo: true, texto: true } };
    const empty = { ...hero, content: { ...hero.content, title: '', subtitle: '' } };

    expect(firstPaintOf(withSections([hidden]))).toBeUndefined();
    expect(firstPaintOf(withSections([empty]))).toBeUndefined();
  });

  it('is absent when a text is moved by an offset', () => {
    const moved = { ...hero, offsets: { ...hero.offsets, titulo: { x: 12, y: 0 } } };

    expect(firstPaintOf(withSections([moved]))).toBeUndefined();
  });

  it('is absent when the hero enters with motion, so the real entrance still plays', () => {
    const rise = { entrance: 'surgir', duration: 700, delay: 0, easing: 'suave', loop: 'nenhuma' };
    const animated = { ...hero, animation: { ...hero.animation, titulo: rise } };

    expect(firstPaintOf(withSections([hero]))).toBeDefined();
    expect(firstPaintOf(withSections([animated as typeof hero]))).toBeUndefined();
  });

  it('is absent when the hero sets any element style the page would apply', () => {
    const styled = {
      ...hero,
      style: {
        card: {
          glass: { blur: 12, saturation: 100, tint: '#000000', opacity: 40, highlight: false },
        },
      },
    };

    expect(firstPaintOf(withSections([styled as unknown as typeof hero]))).toBeUndefined();
  });

  it('keeps the eyebrow unless the owner hid it', () => {
    const withEyebrow = { ...hero, content: { ...hero.content, eyebrow: 'new' } };

    expect(firstPaintOf(withSections([withEyebrow]))?.eyebrow).toBe('new');
    expect(
      firstPaintOf(withSections([{ ...withEyebrow, hide: { ...withEyebrow.hide, selo: true } }]))
        ?.eyebrow,
    ).toBeUndefined();
  });
});

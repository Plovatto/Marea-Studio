import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { firstPaintOf } from '../src/first-paint.ts';
import { renderSite } from '../src/index.ts';
import { cta, hero, site } from './fixtures.ts';

const styleOf = (style: object) =>
  /style="([^"]*)"/u.exec(renderToStaticMarkup(<i style={style} />))?.[1] ?? '';

const withSections = (sections: (typeof site)['sections']) => ({ ...site, sections });

describe('first paint', () => {
  it('describes the first visible hero with the page and section colors', () => {
    const paint = firstPaintOf(withSections([hero, cta]));

    expect(paint?.title).toBe(hero.content.title);
    expect(paint?.lead).toBe(hero.content.subtitle);
    expect(paint?.section.type).toBe('hero');
    expect(paint?.siteStyle.background).toBeTypeOf('string');
    expect(paint?.sectionStyle.color).toBeTypeOf('string');
  });

  it('matches what the page draws, so the swap does not move anything', () => {
    const paint = firstPaintOf(withSections([hero, cta]));
    const page = renderToStaticMarkup(renderSite(withSections([hero, cta]), 'pt-BR'));

    if (paint === undefined) throw new Error('the first hero has no first paint');
    expect(page).toContain(`style="${styleOf(paint.siteStyle)}"`);
    expect(page).toContain(`style="${styleOf(paint.sectionStyle)}`);
    expect(page).toContain(`data-variant="${paint.section.variant}"`);
    expect(page).toContain(`data-padding="${paint.section.padding}"`);
    expect(page).toContain(`data-align="${paint.section.align}"`);
    expect(page).toContain('<div class="mb-hero"><div class="mb-stack">');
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
});

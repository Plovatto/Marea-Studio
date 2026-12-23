import { presetAnimation, sectionSchema } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ImageRoot, renderSite } from '../src/index.ts';
import { html, site } from './fixtures.ts';

const PHOTO = 'sites/site-1/img/photoana001.webp';
const HOSTILE = '<script>alert(1)</script><img src=x onerror=alert(1)>';

const item = (index: number, change: object = {}) => ({
  id: `quote${String(index).padStart(5, '0')}`,
  text: `Great service ${String(index)}`,
  author: `Ana ${String(index)}`,
  ...change,
});

const testimonials = (change: object = {}, items: object[] = [item(1), item(2), item(3)]) =>
  sectionSchema.parse({
    id: 'testimsec1',
    type: 'testimonials',
    name: 'Testimonials',
    hidden: false,
    showOn: 'todos',
    variant: 'cards',
    padding: 'm',
    align: 'center',
    divider: 'none',
    content: { title: 'What people say' },
    items,
    hide: {},
    offsets: {},
    partStyles: {},
    background: { type: 'tema' },
    animation: presetAnimation('testimonials', 'padrao'),
    free: [],
    ...change,
  });

const draw = (section: ReturnType<typeof testimonials>) => html([section]);

describe('testimonials block', () => {
  it('renders each testimonial as a figure with a quote and a caption', () => {
    const page = draw(testimonials());
    expect(page.match(/<figure class="mb-testimonial-figure">/g)).toHaveLength(3);
    expect(page.match(/<blockquote class="mb-testimonial-quote">/g)).toHaveLength(3);
    expect(page.match(/<figcaption class="mb-testimonial-by">/g)).toHaveLength(3);
    expect(page).toContain(
      '<blockquote class="mb-testimonial-quote"><p class="mb-testimonial-text">Great service 1</p>',
    );
    expect(page).toContain('<span class="mb-testimonial-author">Ana 1</span>');
  });

  it('puts the cards in a grid of up to three columns and the list in one', () => {
    expect(draw(testimonials())).toContain('data-columns="3"');
    expect(draw(testimonials({}, [item(1), item(2)]))).toContain('data-columns="2"');
    expect(draw(testimonials({}, [item(1)]))).toContain('data-columns="1"');
    const list = draw(testimonials({ variant: 'lista' }));
    expect(list).toContain('data-columns="1"');
    expect(
      list.match(/class="mb-card mb-testimonial" data-style="[a-z]+" data-variant="lista"/g),
    ).toHaveLength(3);
  });

  it('shows the role only when there is one', () => {
    const page = draw(
      testimonials({}, [item(1, { role: 'Baker' }), item(2), item(3, { role: '' })]),
    );
    expect(page.match(/mb-testimonial-role/g)).toHaveLength(1);
    expect(page).toContain('<span class="mb-testimonial-role">Baker</span>');
  });

  it('draws the photo with the author name as its description, only when there is one', () => {
    const page = draw(testimonials({}, [item(1, { photo: PHOTO }), item(2)]));
    expect(page.match(/<img /g)).toHaveLength(1);
    expect(page).toContain('src="/_img/photoana001.webp" alt="Ana 1"');
    expect(page).toContain('loading="lazy"');
  });

  it('reads the photo from the image root of the page', () => {
    const page = renderToStaticMarkup(
      <ImageRoot value="/editar/s1/imagens/">
        {renderSite(
          { ...site, sections: [testimonials({}, [item(1, { photo: PHOTO })])] },
          'pt-BR',
        )}
      </ImageRoot>,
    );
    expect(page).toContain('src="/editar/s1/imagens/photoana001.webp"');
  });

  it('renders every text as text, escaping markup', () => {
    const page = draw(
      testimonials({}, [item(1, { text: HOSTILE, author: HOSTILE, role: HOSTILE, photo: PHOTO })]),
    );
    expect(page).not.toContain('<script>');
    expect(page).not.toContain('<img src=x');
    expect(page).toContain('&lt;script&gt;');
    expect(page).toContain('alt="&lt;script&gt;');
  });

  it('keeps line breaks and long words inside the card, with accents and emoji intact', () => {
    const long = 'x'.repeat(300);
    const page = draw(
      testimonials({}, [item(1, { text: `Ótimo 😀\n${long}`, author: 'João Þór' })]),
    );
    expect(page).toContain('Ótimo 😀\n');
    expect(page).toContain('João Þór');
  });

  it('leaves out the cards when the items are hidden', () => {
    const page = draw(testimonials({ hide: { itens: true } }));
    expect(page).not.toContain('mb-testimonial');
    expect(page).toContain('What people say');
  });

  it('marks the texts of each testimonial with its field and item for the editor', () => {
    const view = { selectedId: null, picked: null };
    const section = testimonials({}, [item(1, { role: 'Baker' })]);
    const page = renderToStaticMarkup(renderSite({ ...site, sections: [section] }, 'pt-BR', view));
    for (const field of ['text', 'author', 'role']) {
      expect(page).toContain(`data-field="${field}" data-item="quote00001"`);
    }
  });
});

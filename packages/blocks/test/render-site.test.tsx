import { LIMITS } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite, UnknownSectionError } from '../src/index.ts';
import { benefits, cta, hero, html, pricing, site, steps } from './fixtures.ts';

const hostile = '<script>x()</script>"><img src=x onerror=x()>';

const linksTo = (page: string, id: string) => page.split(`href="#${id}"`).length - 1;

const benefitVariants = [
  { variant: 'cards', columns: 3 },
  { variant: 'lista', columns: 1 },
  { variant: 'limpo', columns: 3 },
];

const stepVariants = [
  { variant: 'linha', columns: 3 },
  { variant: 'lista', columns: 1 },
];

describe('renderSite', () => {
  it('renders the example site with its language, hero and final call', () => {
    const page = renderToStaticMarkup(renderSite(site, 'pt-BR'));
    expect(page).toContain('lang="pt-BR"');
    expect(page).toContain(`id="${hero.id}"`);
    expect(page).toContain(`id="${cta.id}"`);
    expect(page).toContain(hero.content.title);
  });

  it('leaves hidden sections out', () => {
    expect(html([{ ...hero, hidden: true }])).not.toContain(`id="${hero.id}"`);
  });

  it.each(['todos', 'pc', 'cel'] as const)('marks where a section shows: %s', (showOn) => {
    expect(html([{ ...hero, showOn }])).toContain(`data-show="${showOn}"`);
  });

  it('keeps an anchor for a section type that has no renderer yet', () => {
    expect(html([pricing])).toContain(`id="${pricing.id}"`);
  });

  it('throws a typed error on an unknown section type', () => {
    const forced = { ...hero, type: 'carousel' } as unknown as typeof hero;
    expect(() => html([forced])).toThrow(UnknownSectionError);
  });

  it('renders hostile text as text', () => {
    const content = { eyebrow: hostile, title: hostile, subtitle: hostile, cta: hostile };
    const page = html([{ ...hero, content }, cta, pricing]);
    expect(page).not.toContain('<script');
    expect(page).not.toContain('<img');
    expect(page).toContain('&lt;script&gt;');
  });
});

describe('hero', () => {
  it.each(['centro', 'esquerda', 'split'] as const)('renders the %s variant', (variant) => {
    const page = html([{ ...hero, variant }]);
    expect(page).toContain(`data-variant="${variant}"`);
    expect(page.includes('mb-visual')).toBe(variant === 'split');
    expect(page).toContain(`data-align="${variant === 'centro' ? 'center' : 'left'}"`);
  });

  it('uses a level one heading', () => {
    expect(html([hero])).toMatch(/<h1[^>]*>/);
  });

  it('scrolls the main button to the final call and the second to the plans', () => {
    const page = html([hero, pricing, cta]);
    expect(page).toContain(`href="#${cta.id}"`);
    expect(page).toContain(`href="#${pricing.id}"`);
  });

  it('drops a button that has no destination', () => {
    expect(html([hero])).not.toContain('<a ');
    expect(html([hero, { ...cta, hidden: true }])).not.toContain('<a ');
  });

  it('drops a button whose destination is missing on some screen', () => {
    expect(html([hero, { ...cta, showOn: 'pc' }])).not.toContain(`href="#${cta.id}"`);
    const onComputer = [
      { ...hero, showOn: 'pc' as const },
      { ...cta, showOn: 'pc' as const },
    ];
    expect(html(onComputer)).toContain(`href="#${cta.id}"`);
  });

  it('drops empty texts and buttons', () => {
    const content = { eyebrow: '', title: '', subtitle: '', cta: '' };
    const page = html([{ ...hero, content }, cta, pricing]);
    expect(page).not.toMatch(/<h1|mb-eyebrow/);
    expect(linksTo(page, pricing.id)).toBe(1);
  });

  it('respects hidden parts', () => {
    const hide = { selo: true, titulo: true, texto: true, botoes: true, midia: true };
    const page = html([{ ...hero, variant: 'split', hide }]);
    expect(page).not.toMatch(/<h1|mb-eyebrow|mb-lead|mb-actions|mb-visual/);
  });

  it('hides only the second button with btn2', () => {
    const page = html([{ ...hero, hide: { btn2: true } }, cta, pricing]);
    expect(page).toContain(`href="#${cta.id}"`);
    expect(linksTo(page, pricing.id)).toBe(1);
  });

  it('adds the arrow only when the theme asks for it', () => {
    expect(html([hero, cta], { buttonArrow: true })).toContain('→');
    expect(html([hero, cta], { buttonArrow: false })).not.toContain('→');
  });
});

describe('final call', () => {
  it('shows title, text and a button to the plans, without a field', () => {
    const page = html([cta, pricing]);
    expect(page).toMatch(/<h2[^>]*>/);
    expect(page).toContain(`href="#${pricing.id}"`);
    expect(page).not.toContain('<input');
  });

  it('drops the button when there are no plans', () => {
    expect(html([cta])).not.toContain('<a ');
  });

  it.each(['left', 'center'] as const)('follows the section alignment: %s', (align) => {
    expect(html([{ ...cta, align }])).toContain(`data-align="${align}"`);
  });
});

const titled = (count: number, text = 'Detalhe') =>
  Array.from({ length: count }, (_, index) => ({
    id: `item00000${String(index).padStart(2, '0')}`,
    title: `Item ${String(index + 1)}`,
    text,
  }));

const count = (page: string, part: string) => page.split(part).length - 1;

describe.each([
  { name: 'benefits', base: benefits, variants: benefitVariants, max: LIMITS.benefits },
  { name: 'how it works', base: steps, variants: stepVariants, max: LIMITS.steps },
])('$name', ({ base, variants, max }) => {
  const section = (patch: object) => ({ ...base, ...patch });

  it.each(variants)('renders the $variant variant in $columns columns', ({ variant, columns }) => {
    const page = html([section({ variant, items: titled(4) })]);
    expect(page).toContain(`data-variant="${variant}"`);
    expect(page).toContain(`data-columns="${String(columns)}"`);
  });

  it.each([
    [1, 1],
    [2, 2],
    [max, 3],
  ])('lays %i items in %i columns', (items, columns) => {
    const page = html([section({ variant: variants[0]?.variant, items: titled(items) })]);
    expect(count(page, '<li')).toBe(items);
    expect(page).toContain(`data-columns="${String(columns)}"`);
  });

  it('numbers the items and titles them below the section heading', () => {
    const page = html([section({ items: titled(2) })]);
    expect(page).toMatch(/<h2[^>]*>/);
    expect(count(page, '<h3')).toBe(2);
    expect(page).toContain('>01<');
    expect(page).toContain('>02<');
  });

  it('drops an empty item text', () => {
    expect(html([section({ items: titled(1, '') })])).not.toContain('mb-item-text');
  });

  it('keeps a very long title and text whole', () => {
    const long = 'a'.repeat(LIMITS.text);
    expect(html([section({ items: titled(1, long) })])).toContain(long);
  });

  it('renders hostile item text as text', () => {
    const items = [{ id: 'item0000000', title: hostile, text: hostile }];
    const page = html([section({ items })]);
    expect(page).not.toContain('<script');
    expect(page).not.toContain('<img');
  });

  it('respects hidden parts', () => {
    const hide = { titulo: true, texto: true, itens: true };
    expect(html([section({ hide })])).not.toMatch(/<h2|<h3|mb-lead|mb-grid/);
  });
});

describe('cards', () => {
  it.each(['cards', 'lista'] as const)('use the theme card style: %s', (variant) => {
    const page = html([{ ...benefits, variant }], { card: 'neon' });
    expect(page).toContain('data-style="neon"');
  });

  it('use the clean style in the limpo variant', () => {
    const page = html([{ ...benefits, variant: 'limpo' }], { card: 'neon' });
    expect(page).toContain('data-style="limpo"');
    expect(page).not.toContain('data-style="neon"');
  });
});

describe('section frame', () => {
  it.each(['s', 'm', 'l'] as const)('marks the padding %s', (padding) => {
    expect(html([{ ...cta, padding }])).toContain(`data-padding="${padding}"`);
  });

  it('paints a plain colour and picks a readable text colour', () => {
    const page = html([{ ...cta, background: { type: 'cor', color: '#101010' } }]);
    expect(page).toContain('background:#101010');
    expect(page).toContain('--mb-fg:#F7F5F2');
  });

  it.each([
    [90, 'linear-gradient(90deg,#FFFFFF,#EEEEEE)'],
    ['radial', 'radial-gradient(circle at 30% 20%,#FFFFFF,#EEEEEE)'],
  ] as const)('paints a gradient at %s', (angle, expected) => {
    const background = { type: 'degrade', from: '#FFFFFF', to: '#EEEEEE', angle } as const;
    const page = html([{ ...cta, background }]);
    expect(page).toContain(`background:${expected}`);
    expect(page).toContain('--mb-fg:#16151A');
  });

  it.each(['onda', 'diagonal'] as const)('draws the %s divider over the next section', (shape) => {
    const next = { ...cta, background: { type: 'cor', color: '#123456' } } as const;
    const page = html([{ ...hero, divider: shape }, next]);
    expect(page).toContain(`data-divider="${shape}"`);
    expect(page).toContain('fill="#123456"');
  });

  it('draws no divider on the last visible section', () => {
    const page = html([
      { ...hero, divider: 'onda' },
      { ...cta, hidden: true },
    ]);
    expect(page).not.toContain('mb-divider');
  });
});

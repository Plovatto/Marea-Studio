import { LIMITS } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SMALL_IMAGE_WIDTH } from '../src/image-src.ts';
import { ImageRoot, renderSite, UnknownSectionError } from '../src/index.ts';
import { styles } from './styles-source.ts';
import { benefits, cta, faq, hero, html, pricing, site, steps } from './fixtures.ts';

const hostile = '<script>x()</script>"><img src=x onerror=x()>';

const LIGHT_PAGE = { pageBg: '#FFFFFF', accent: '#0E6E78' };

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

  it('throws a typed error on an unknown section type', () => {
    const forced = { ...hero, type: 'not_a_section' } as unknown as typeof hero;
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

type Plan = (typeof pricing)['items'][number];

const plan = (patch: Partial<Plan> = {}, index = 0): Plan => ({
  id: `plan00000${String(index).padStart(2, '0')}`,
  name: 'Essencial',
  price: { type: 'amount', amount_minor: 2900, currency: 'BRL' },
  period: 'month',
  features: ['Uma peça por mês'],
  highlighted: false,
  button: { text: 'Assinar' },
  ...patch,
});

const priced = (amount_minor: number, currency: 'BRL' | 'USD' | 'EUR' | 'GBP' = 'BRL') =>
  plan({ price: { type: 'amount', amount_minor, currency } });

const plans = (items: Plan[], patch: object = {}) => ({ ...pricing, items, ...patch });

const text = (page: string) => page.replaceAll(/\s/gu, ' ');

describe('pricing', () => {
  it.each([
    [1, 'cards', 1],
    [LIMITS.plans, 'cards', 3],
    [LIMITS.plans, 'lista', 1],
  ] as const)('lays %i plans as %s in %i columns', (total, variant, columns) => {
    const items = Array.from({ length: total }, (_, index) => plan({}, index));
    const page = html([plans(items, { variant })]);
    expect(count(page, '<h3')).toBe(total);
    expect(page).toContain(`data-columns="${String(columns)}"`);
  });

  it('marks only the highlighted plan', () => {
    const page = html([plans([plan({ highlighted: true }), plan({}, 1)])]);
    expect(count(page, 'data-highlighted')).toBe(1);
    expect(count(page, 'Mais escolhido')).toBe(1);
  });

  it.each([
    [0, 'R$ 0'],
    [1, 'R$ 0,01'],
    [2990, 'R$ 29,90'],
    [LIMITS.priceMinor, 'R$ 1.000.000'],
  ])('formats %i cents as %s', (amount, expected) => {
    expect(text(html([plans([priced(amount)])]))).toContain(`>${expected}<`);
  });

  it.each([
    ['BRL', 'R$'],
    ['USD', 'US$'],
    ['EUR', '€'],
    ['GBP', '£'],
  ] as const)('shows %s as %s', (currency, symbol) => {
    expect(html([plans([priced(2900, currency)])])).toContain(symbol);
  });

  it.each([
    ['pt-BR', 'R$ 29,90', '/mês', 'Mais escolhido'],
    ['en', 'R$29.90', '/mo', 'Most popular'],
    ['es', '29,90 BRL', '/mes', 'Más elegido'],
    ['fr', '29,90 R$', '/mois', 'Le plus choisi'],
    ['de', '29,90 R$', '/Monat', 'Am beliebtesten'],
    ['it', '29,90 BRL', '/mese', 'Il più scelto'],
  ] as const)('writes price and labels in %s', (lang, amount, per, most) => {
    const section = plans([{ ...priced(2990), highlighted: true }]);
    const page = text(renderToStaticMarkup(renderSite({ ...site, sections: [section] }, lang)));
    expect(page).toContain(amount);
    expect(page).toContain(per);
    expect(page).toContain(most);
  });

  it.each([
    ['year', '/ano'],
    ['once', undefined],
  ] as const)('labels the %s period', (period, per) => {
    const page = html([plans([plan({ period })])]);
    expect(page.includes('mb-per')).toBe(per !== undefined);
    if (per) expect(page).toContain(per);
  });

  it('writes "on request" without a period', () => {
    const page = html([plans([plan({ price: { type: 'on_request' } })])]);
    expect(page).toContain('Sob consulta');
    expect(page).not.toContain('mb-per');
  });

  it('scrolls a plan button without destination to the final call', () => {
    expect(linksTo(html([plans([plan()]), cta]), cta.id)).toBeGreaterThan(0);
    expect(html([plans([plan()])])).not.toContain('<a ');
  });

  it('scrolls a plan button to its chosen section only while it is visible', () => {
    const button = { text: 'Ver', targetSectionId: hero.id };
    const section = plans([plan({ button })]);
    expect(linksTo(html([hero, section]), hero.id)).toBe(1);
    expect(linksTo(html([{ ...hero, hidden: true }, section, cta]), cta.id)).toBe(0);
  });

  it('renders hostile plan text as text', () => {
    const items = [plan({ name: hostile, features: [hostile, hostile] })];
    const page = html([plans(items)]);
    expect(page).not.toContain('<script');
    expect(page).not.toContain('<img');
  });

  it('respects hidden parts', () => {
    expect(linksTo(html([plans([plan()], { hide: { botoes: true } }), cta]), cta.id)).toBe(0);
    expect(html([plans([plan()], { hide: { itens: true } })])).not.toContain('mb-grid');
  });
});

describe('faq', () => {
  const questions = (total: number, answer = 'Sim.') => ({
    ...faq,
    items: Array.from({ length: total }, (_, index) => ({
      id: `quest00000${String(index).padStart(2, '0')}`,
      question: `Pergunta ${String(index + 1)}?`,
      answer,
    })),
  });

  it.each([1, LIMITS.questions])('renders %i closed questions', (total) => {
    const page = html([questions(total)]);
    expect(count(page, '<details')).toBe(total);
    expect(count(page, '<summary')).toBe(total);
    expect(page).not.toContain(' open');
  });

  it('keeps a very long answer and renders hostile text as text', () => {
    const long = 'a'.repeat(LIMITS.answer);
    expect(html([questions(1, long)])).toContain(long);
    expect(html([questions(1, hostile)])).not.toContain('<script');
  });

  it('respects hidden parts', () => {
    const page = html([{ ...faq, hide: { titulo: true, itens: true } }]);
    expect(page).not.toMatch(/<h2|<details/);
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

  it('paints the theme background with no drawing', () => {
    const page = html([{ ...cta, background: { type: 'tema' } }]);
    expect(page).toContain(`id="${cta.id}"`);
    expect(page).toMatch(/<section[^>]*style="background:#[0-9A-F]{6};/);
  });

  it.each([
    ['pontos', 'radial-gradient(#0E6E7855 1.4px,transparent 1.6px) 0 0/22px 22px'],
    ['grade', 'linear-gradient(#0E6E7833 1px,transparent 1px) 0 0/32px 32px'],
    ['listras', 'repeating-linear-gradient(135deg,#0E6E7822 0 14px,transparent 14px 32px)'],
    ['granulado', 'radial-gradient(#00000018 1px,transparent 1px) 0 0/4px 4px'],
    ['holofote', 'radial-gradient(ellipse at 50% 0%,#0E6E7855,transparent 65%)'],
  ] as const)('paints the %s effect from closed values over the page colour', (pattern, layer) => {
    const page = html([{ ...cta, background: { type: 'efeito', pattern } }], LIGHT_PAGE);
    expect(page).toContain(layer);
    expect(page).toContain(',#FFFFFF;');
    expect(page).not.toMatch(/url\(|javascript|<script|expression/i);
  });

  it('uses light grain on a dark page', () => {
    const page = html([{ ...cta, background: { type: 'efeito', pattern: 'granulado' } }], {
      pageBg: '#0B0B10',
      accent: '#0E6E78',
    });
    expect(page).toContain('radial-gradient(#FFFFFF22 1px,transparent 1px)');
  });

  it('keeps the effect out of the next divider colour', () => {
    const effect = { ...cta, background: { type: 'efeito', pattern: 'pontos' } } as const;
    const page = html([{ ...hero, divider: 'onda' }, effect], LIGHT_PAGE);
    expect(page).toContain('fill="#FFFFFF"');
  });

  it.each(['onda', 'diagonal'] as const)('draws the %s divider over the next section', (shape) => {
    const next = { ...cta, background: { type: 'cor', color: '#123456' } } as const;
    const page = html([{ ...hero, divider: shape }, next]);
    expect(page).toContain(`data-divider="${shape}"`);
    expect(page).toContain('fill="#123456"');
  });

  it.each(['parada', 'zoom', 'paralaxe'] as const)(
    'draws the %s image under its overlay with light text on a dark base',
    (effect) => {
      const photo = {
        type: 'imagem',
        imageKey: 'sites/a/img/photo12345.jpg',
        effect,
        overlay: 65,
      } as const;
      const page = html([
        { ...hero, divider: 'onda' },
        { ...cta, background: photo },
      ]);
      expect(page).toContain(
        `<span class="mb-photo" aria-hidden="true" data-effect="${effect}" data-phone="" style="background-image:linear-gradient(rgba(0,0,0,0.65),rgba(0,0,0,0.65)),url(&quot;/_img/photo12345.jpg&quot;);--mb-photo-phone:linear-gradient(rgba(0,0,0,0.65),rgba(0,0,0,0.65)),url(&quot;/_img/s/photo12345.jpg&quot;)"></span><div class="mb-inner">`,
      );
      expect(page).toContain('background:#1B1A1F');
      expect(page).toContain('fill="#1B1A1F"');
      expect(page).toContain('--mb-fg:#F7F5F2');
    },
  );

  it('uses the same small width as the upload limit', () => {
    expect(SMALL_IMAGE_WIDTH).toBe(LIMITS.smallImageSide);
  });

  it('swaps in the small photo on phones and keeps the editor root on one file', () => {
    expect(styles).toMatch(
      /@media \(width < 600px\) \{\s*\.mb-photo\[data-phone\] \{\s*background-image: var\(--mb-photo-phone\) !important;/u,
    );
    const photo = {
      type: 'imagem',
      imageKey: 'sites/a/img/photo12345.jpg',
      effect: 'parada',
      overlay: 0,
    } as const;
    const inEditor = renderToStaticMarkup(
      <ImageRoot value="/editar/s1/imagens/">
        {renderSite({ ...site, sections: [{ ...cta, background: photo }] }, 'pt-BR')}
      </ImageRoot>,
    );
    expect(inEditor).toContain('/editar/s1/imagens/photo12345.jpg');
    expect(inEditor).not.toContain('data-phone');
    expect(inEditor).not.toContain('--mb-photo-phone');
  });

  it('keeps the image layer behind the text and still when motion is reduced', () => {
    expect(styles).toMatch(/\.mb-photo \+ \.mb-inner \{\s*position: relative;/u);
    const reduced = styles.slice(styles.indexOf('mb-photo-zoom {'));
    expect(reduced).toMatch(
      /prefers-reduced-motion: reduce\) \{\s*\.mb-photo\[data-effect='zoom'\] \{\s*animation: none;/u,
    );
  });

  it('draws no divider on the last visible section', () => {
    const page = html([
      { ...hero, divider: 'onda' },
      { ...cta, hidden: true },
    ]);
    expect(page).not.toContain('mb-divider');
  });
});

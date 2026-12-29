import {
  FREE_HOVERS,
  FREE_IMAGE_CORNERS,
  FREE_IMAGE_FRAMES,
  FREE_KINDS,
  FREE_OPACITIES,
  FREE_SHAPES,
  FREE_TEXT_SIZES,
  FREE_TEXT_WEIGHTS,
  LIMITS,
  LOGO_FONTS,
  sectionSchema,
  SIZES,
} from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { contrast, mix, readable, sectionPalette, type Mare } from '../src/colors.ts';
import { sectionMotion } from '../src/motion.ts';
import followSource from '../src/use-motion.ts?raw';
import { renderSite } from '../src/index.ts';
import { cta, hero, html, pricing, site } from './fixtures.ts';
import { BACKGROUNDS, hostile, mediaBlock, PAGE_ACCENTS, styles } from './samples.ts';

type Section = Parameters<typeof html>[0][number];
type Kind = (typeof FREE_KINDS)[number];

const KEY = 'sites/site-1/img/freephoto01.webp';
const RISE = { entrance: 'zoomin', duration: 700, delay: 0, easing: 'suave', loop: 'nenhuma' };
const PLACE = { x: 100, y: 40, w: 200, rot: 0, z: 1, opacity: 100 };

const PEARL_MARE: Mare = {
  type: 'mare',
  preset: 'pearl',
  style: 'silk',
  colors: ['#E9E4F5', '#F6EEF0', '#FFFFFF', '#E3ECF7', '#D9D2EC', '#B8B0D0'],
  background: '#F4F1F8',
  speed: 1,
  scale: 1.2,
  amplitude: 0.5,
  warp: 0.4,
  sheen: 1.2,
  tilt: 0,
  grain: 0,
  seed: 7,
  pointer: 'none',
  splash: false,
  parallax: true,
  overlay: 45,
};

const GROUNDS = [
  ...BACKGROUNDS,
  PEARL_MARE,
  { type: 'imagem', imageKey: 'sites/site-1/img/photo12345.webp', effect: 'parada', overlay: 0 },
  { type: 'degrade', from: '#FFF9B0', to: '#0D1F2B', angle: 'radial' },
] as const;

const SAMPLES: Record<Kind, Record<string, unknown>> = {
  imagem: { kind: 'imagem', image: { key: KEY, alt: 'Equipe' }, corners: 'suave', frame: 'sombra' },
  texto: { kind: 'texto', text: 'Feito à mão', size: 'g', font: 'titulos', weight: 'forte' },
  botao: { kind: 'botao', text: 'Ver planos', targetSectionId: pricing.id, size: 'm' },
  selo: { kind: 'selo', text: 'NOVO', spin: false },
  forma: { kind: 'forma', shape: 'bolha', glow: false },
  estrela: { kind: 'estrela', spin: false },
};

const element = (kind: Kind, extra: Record<string, unknown> = {}, id = `free${kind}0000`) => ({
  id,
  ...PLACE,
  ...SAMPLES[kind],
  ...extra,
});

const withFree = (free: unknown[], section: Section = cta, extra: object = {}) =>
  sectionSchema.parse({ ...section, ...extra, free });

const page = (free: unknown[], section: Section = cta, extra: object = {}) =>
  html([withFree(free, section, extra), pricing]);

const boxes = (markup: string) =>
  [...markup.matchAll(/<div class="mb-free"[^>]*>/gu)].map((match) => match[0]);

const only = (markup: string) => {
  const [box] = boxes(markup);
  if (!box) throw new Error('no free element was drawn');
  return box;
};

const slots = (markup: string) =>
  [...markup.matchAll(/<div class="mb-free-slot"[^>]*>/gu)].map((match) => match[0]);

const slotOf = (markup: string) => {
  const [slot] = slots(markup);
  if (!slot) throw new Error('no free element was placed');
  return slot;
};

const styleOf = (tag: string) => {
  const start = tag.indexOf('style="') + 'style="'.length;
  const pairs = tag
    .slice(start, tag.indexOf('"', start))
    .split(';')
    .map((pair) => [pair.slice(0, pair.indexOf(':')), pair.slice(pair.indexOf(':') + 1)]);
  return Object.fromEntries(pairs) as Record<string, string | undefined>;
};

const drawn = (kind: Kind, extra: Record<string, unknown> = {}) => page([element(kind, extra)]);

const ruleFor = (selector: string) => {
  const start = styles.indexOf(`${selector} {`);
  return start === -1 ? '' : styles.slice(start, styles.indexOf('}', start));
};

describe('free elements', () => {
  it('draws nothing extra for a section without free elements', () => {
    expect(html([cta])).not.toContain('mb-free');
  });

  it('places each element in one layer after the section content', () => {
    const markup = page(FREE_KINDS.map((kind) => element(kind)));
    expect(boxes(markup)).toHaveLength(FREE_KINDS.length);
    expect(markup.indexOf('mb-free-layer')).toBeGreaterThan(markup.indexOf('mb-inner'));
    expect(markup.match(/mb-free-layer/gu)).toHaveLength(1);
  });

  it('turns the position into validated CSS values', () => {
    const markup = drawn('forma', { x: 573, y: 2000, w: 24, rot: -45, opacity: 50 });
    expect(styleOf(slotOf(markup))).toMatchObject({
      '--mb-free-x': '57.3%',
      '--mb-free-w': '24px',
      '--mb-free-y': '2000px',
    });
    expect(styleOf(only(markup))).toMatchObject({
      '--mb-free-rot': '-45deg',
      '--mb-free-opacity': '0.5',
    });
  });

  it('keeps an element below the end of a short section inside it', () => {
    const markup = drawn('botao', { y: LIMITS.freeY });
    expect(styleOf(slotOf(markup))['--mb-free-y']).toBe('2000px');
    expect(slotOf(markup)).toContain('data-safe="true"');
    const slot = ruleFor('.mb-free-slot');
    expect(slot).toContain('top: var(--mb-free-safe)');
    expect(slot).toContain('bottom: var(--mb-free-safe)');
    expect(slot).toContain('flex-direction: column');
    const room = ruleFor('.mb-free-slot::before');
    expect(room).toContain('flex: 0 1 var(--mb-free-y)');
    expect(room).toContain('min-height: 0');
    expect(ruleFor('.mb-free')).toContain('flex: none');
  });

  it('keeps room for the focus ring around buttons only', () => {
    expect(ruleFor('.mb-free-slot[data-safe]')).toContain('--mb-free-safe: 6px');
    expect(slotOf(drawn('forma'))).not.toContain('data-safe');
  });

  it.each(FREE_OPACITIES)('fades a decorative element to %i percent', (opacity) => {
    const style = styleOf(only(drawn('forma', { opacity })));
    expect(style['--mb-free-opacity']).toBe(opacity === 100 ? undefined : String(opacity / 100));
  });

  it('leaves out rotation and opacity when they change nothing', () => {
    const style = styleOf(only(drawn('forma')));
    expect(style['--mb-free-rot']).toBeUndefined();
    expect(style['--mb-free-opacity']).toBeUndefined();
  });

  it('keeps an element at the right edge inside the section at any width', () => {
    const style = styleOf(slotOf(drawn('forma', { x: LIMITS.freeX, w: LIMITS.freeWidth })));
    expect(style['--mb-free-x']).toBe('100%');
    expect(style['--mb-free-w']).toBe('1200px');
    const slot = ruleFor('.mb-free-slot');
    expect(slot).toContain('--mb-free-span: min(var(--mb-free-w), 100% - 2 * var(--mb-free-safe))');
    expect(slot.replaceAll(/\s+/gu, ' ')).toContain(
      'left: max( var(--mb-free-safe), min(var(--mb-free-x), 100% - var(--mb-free-safe) - var(--mb-free-span)) )',
    );
    expect(slot).toContain('width: var(--mb-free-span)');
    const layer = ruleFor('.mb-free-layer');
    expect(layer).toContain('overflow: clip');
    expect(layer).toContain('inset: 0');
  });

  it('reads top to bottom, then left to right, and paints by layer, then list order', () => {
    const markup = page([
      element('forma', { y: 300, z: 2 }, 'shapelow01'),
      element('forma', { y: 10, x: 500, z: 1 }, 'shaperight'),
      element('forma', { y: 10, x: 20, z: 1 }, 'shapeleft1'),
      element('forma', { y: 300, z: 2 }, 'shapelow02'),
    ]);
    expect(slots(markup).map((slot) => styleOf(slot)['z-index'])).toEqual([
      '102',
      '101',
      '200',
      '203',
    ]);
  });

  it('writes text as text', () => {
    const markup = page([
      element('texto', { text: `${hostile}\nlinha` }),
      element('selo', { text: hostile }, 'badge00001'),
      element('botao', { text: hostile }, 'button0001'),
      element('imagem', { image: { key: KEY, alt: hostile } }, 'photo00001'),
    ]);
    expect(markup).not.toContain('<script>');
    expect(markup).toContain('&lt;script&gt;x()&lt;/script&gt;\nlinha');
  });
});

describe('free images', () => {
  it('shows the photo with its description', () => {
    const markup = drawn('imagem');
    expect(markup).toContain('src="/_img/freephoto01.webp"');
    expect(markup).toContain('alt="Equipe"');
    expect(markup).not.toContain('role="presentation"');
  });

  it('offers the small copy to phones and the full one to wide screens', () => {
    const markup = drawn('imagem');
    expect(markup).toContain(
      'srcSet="/_img/s/freephoto01.webp 828w, /_img/freephoto01.webp 1600w"',
    );
    expect(markup).toContain('sizes="(width &lt; 600px) 276px, 1600px"');
  });

  it('marks a photo without a description as decorative', () => {
    const markup = drawn('imagem', { image: { key: KEY, alt: '' } });
    expect(markup).toContain('alt=""');
    expect(markup).toContain('role="presentation"');
  });

  it('draws nothing for an empty frame', () => {
    expect(boxes(page([element('imagem', { image: undefined })]))).toEqual([]);
  });

  it.each(FREE_IMAGE_CORNERS)('draws the %s corners', (corners) => {
    expect(only(drawn('imagem', { corners }))).toContain(`data-corners="${corners}"`);
    if (corners !== 'suave') {
      expect(ruleFor(`.mb-free[data-corners='${corners}'] > .mb-free-body`)).toContain(
        'border-radius',
      );
    }
  });

  it.each(FREE_IMAGE_FRAMES)('draws the %s frame', (frame) => {
    expect(only(drawn('imagem', { frame }))).toContain(`data-frame="${frame}"`);
    if (frame !== 'nenhuma') {
      expect(ruleFor(`.mb-free[data-frame='${frame}'] > .mb-free-body`)).not.toBe('');
    }
  });

  it('keeps the photo shape and falls back to 4:3 until it loads', () => {
    expect(ruleFor(".mb-free[data-kind='imagem'] > .mb-free-body")).toContain(
      'aspect-ratio: auto 4 / 3',
    );
    expect(ruleFor(".mb-free[data-corners='circulo'] > .mb-free-body")).toContain(
      'aspect-ratio: 1',
    );
  });
});

describe('free text', () => {
  it.each(FREE_TEXT_SIZES)('draws the %s size', (size) => {
    expect(only(drawn('texto', { size }))).toContain(`data-size="${size}"`);
  });

  it.each(LOGO_FONTS)('draws the %s font role', (font) => {
    expect(only(drawn('texto', { font }))).toContain(`data-font="${font}"`);
  });

  it.each(FREE_TEXT_WEIGHTS)('draws the %s weight', (weight) => {
    expect(only(drawn('texto', { weight }))).toContain(`data-weight="${weight}"`);
  });

  it('has a rule for every size but the default and keeps line breaks', () => {
    for (const size of FREE_TEXT_SIZES.filter((entry) => entry !== 'g')) {
      expect(ruleFor(`.mb-free[data-size='${size}'] > .mb-free-body`)).toContain('font-size');
    }
    const text = ruleFor(".mb-free[data-kind='texto'] > .mb-free-body");
    expect(text).toContain('white-space: pre-wrap');
    expect(text).toContain('overflow-wrap: anywhere');
  });

  it('uses the section text color when no color is chosen', () => {
    expect(styleOf(only(drawn('texto'))).color).toBeUndefined();
  });

  describe.each(GROUNDS)('on the %o background', (background) => {
    it.each(PAGE_ACCENTS)('keeps every text readable on %s with %s', (pageBg, accent) => {
      const palette = sectionPalette(background, pageBg, accent);
      for (const color of [undefined, '#FFFFFF', '#777777', accent]) {
        for (const loop of ['nenhuma', 'respirar']) {
          const text = element('texto', { color, opacity: 25, animation: { ...RISE, loop } });
          const section = withFree([text], cta, { background });
          const style = styleOf(only(html([section], { pageBg, accent })));
          const ink = style.color ?? palette.fg;
          const breath = (style['--mb-run'] ?? '').includes('mb-loop-respirar') ? 0.65 : 1;
          const opacity = Number(style['--mb-free-opacity'] ?? '1') * breath;
          for (const stop of palette.stops) {
            expect(contrast(mix(stop, ink, opacity), stop)).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    });
  });

  it('counts the breathing loop when it keeps an opacity', () => {
    const breathing = (opacity: number) =>
      styleOf(
        only(
          drawn('texto', {
            color: '#000000',
            opacity,
            animation: { ...RISE, loop: 'respirar' },
          }),
        ),
      )['--mb-free-opacity'];
    expect(breathing(50)).toBeUndefined();
    expect(
      styleOf(only(drawn('texto', { color: '#000000', opacity: 50 })))['--mb-free-opacity'],
    ).toBe('0.75');
    const grey = withFree(
      [element('texto', { opacity: 25, animation: { ...RISE, loop: 'respirar' } })],
      cta,
      { background: { type: 'cor', color: '#777777' } },
    );
    const calm = styleOf(only(html([grey])));
    expect(calm['--mb-run']).toContain('mb-in-zoomin');
    expect(calm['--mb-run']).not.toContain('mb-loop-respirar');
    expect(styles).toMatch(/@keyframes mb-loop-respirar \{\s+50% \{\s+opacity: 0\.65;/u);
  });

  it('remembers readable colors without changing them', () => {
    const stops = sectionPalette(PEARL_MARE, '#FFFFFF', '#0E6E78').stops;
    const first = readable('#777777', stops);
    expect(readable('#777777', [...stops])).toBe(first);
    expect(readable('#777777', stops)).toBe(first);
    for (let shade = 0; shade < 300; shade += 1) {
      readable(`#${shade.toString(16).padStart(6, '0')}`, stops);
    }
    expect(readable('#777777', stops)).toBe(first);
    expect(contrast(first, stops[0] ?? '')).toBeGreaterThanOrEqual(4.5);
  });

  const faded = (pageBg: string, color: string, opacity: number) =>
    styleOf(only(html([withFree([element('texto', { color, opacity })])], { pageBg })))[
      '--mb-free-opacity'
    ];

  it('keeps the chosen opacity while the text stays readable', () => {
    expect(faded('#FFFFFF', '#000000', 75)).toBe('0.75');
    expect(faded('#000000', '#FFFFFF', 50)).toBe('0.5');
  });

  it('raises the opacity of faint text only as far as needed', () => {
    expect(faded('#000000', '#FFFFFF', 25)).toBe('0.5');
    expect(faded('#FFFFFF', '#000000', 25)).toBe('0.75');
    expect(faded('#FFFFFF', '#767676', 75)).toBeUndefined();
  });
});

describe('free buttons', () => {
  it('links to the chosen section like every other button', () => {
    const markup = drawn('botao');
    expect(markup).toContain(`href="#${pricing.id}"`);
    expect(markup).toContain('class="mb-button"');
  });

  it.each(SIZES)('draws the %s size', (size) => {
    expect(drawn('botao', { size })).toMatch(
      new RegExp(`class="mb-button"[^>]*data-size="${size}"`, 'u'),
    );
  });

  it('is not drawn when its section is hidden or missing', () => {
    const hidden = html([withFree([element('botao')]), { ...pricing, hidden: true }]);
    expect(boxes(hidden)).toEqual([]);
    expect(boxes(html([withFree([element('botao')])]))).toEqual([]);
  });

  it('goes to the closing call without a chosen section', () => {
    const markup = html([withFree([element('botao', { targetSectionId: undefined })], hero), cta]);
    const start = markup.indexOf('mb-free-layer');
    expect(markup.slice(start, markup.indexOf('</section>', start))).toContain(`href="#${cta.id}"`);
  });

  it('keeps the button fully opaque so its text stays readable', () => {
    expect(styleOf(only(drawn('botao', { opacity: 25 })))['--mb-free-opacity']).toBeUndefined();
  });

  it('is the only free element that takes the pointer without a hover', () => {
    expect(ruleFor(".mb-free[data-kind='botao'],\n.mb-free[data-hover]")).toContain(
      'pointer-events: auto',
    );
    expect(ruleFor('.mb-free-layer')).toContain('pointer-events: none');
  });

  it('keeps the button target at least 24 px', () => {
    for (const size of SIZES) {
      const height = /min-height: (\d+)px/u.exec(ruleFor(`.mb-button[data-size='${size}']`));
      expect(Number(height?.[1])).toBeGreaterThanOrEqual(24);
    }
  });
});

describe('free badges, shapes and sparkles', () => {
  it('puts readable ink on a chosen badge color', () => {
    for (const color of ['#FFF9B0', '#000000', '#777777', '#FFFFFF']) {
      const style = styleOf(only(drawn('selo', { color })));
      expect(style['--mb-free-fill']).toBe(color);
      expect(contrast(style['--mb-free-ink'] ?? '', color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('uses the accent and its readable ink without a chosen color', () => {
    const badge = ruleFor(".mb-free[data-kind='selo'] > .mb-free-body");
    expect(badge).toContain('var(--mb-free-fill, var(--mb-accent))');
    expect(badge).toContain('var(--mb-free-ink, var(--mb-on-accent))');
  });

  it('keeps badge text readable when the badge fades', () => {
    for (const opacity of FREE_OPACITIES) {
      const style = styleOf(only(drawn('selo', { color: '#777777', opacity })));
      const alpha = Number(style['--mb-free-opacity'] ?? '1');
      const ink = style['--mb-free-ink'] ?? '';
      for (const ground of ['#FFFFFF']) {
        expect(
          contrast(mix(ground, ink, alpha), mix(ground, '#777777', alpha)),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(['#000000', '#777777', '#0D1F2B', '#FFF9B0'])(
    'keeps faded badge text readable on a %s page',
    (pageBg) => {
      const grounds = sectionPalette({ type: 'tema' }, pageBg, '#0E6E78').stops;
      for (const color of ['#FFFFFF', '#777777', '#0E6E78']) {
        for (const opacity of FREE_OPACITIES) {
          const badge = withFree([element('selo', { color, opacity })]);
          const style = styleOf(only(html([badge], { pageBg })));
          const alpha = Number(style['--mb-free-opacity'] ?? '1');
          const ink = style['--mb-free-ink'] ?? '';
          for (const ground of grounds) {
            expect(
              contrast(mix(ground, ink, alpha), mix(ground, color, alpha)),
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    },
  );

  it('never shrinks badge text below 12 px', () => {
    expect(ruleFor(".mb-free[data-kind='selo'] > .mb-free-body")).toContain(
      'max(12px, 100cqw / 6)',
    );
  });

  it.each(FREE_SHAPES)('draws the %s shape', (shape) => {
    expect(only(drawn('forma', { shape }))).toContain(`data-shape="${shape}"`);
    expect(ruleFor(`.mb-free[data-shape='${shape}'] > .mb-free-body`)).not.toBe('');
  });

  it('blurs a glowing shape', () => {
    expect(only(drawn('forma', { glow: true }))).toContain('data-halo="true"');
    expect(only(drawn('forma'))).not.toContain('data-halo');
  });

  it.each<Kind>(['forma', 'estrela'])('hides the %s from screen readers', (kind) => {
    expect(only(drawn(kind))).toContain('aria-hidden="true"');
  });

  it.each<Kind>(['imagem', 'texto', 'botao', 'selo'])(
    'lets screen readers reach the %s',
    (kind) => {
      expect(only(drawn(kind))).not.toContain('aria-hidden');
    },
  );

  it('adds no tab stops but the buttons', () => {
    const markup = page(FREE_KINDS.map((kind) => element(kind)));
    const start = markup.indexOf('mb-free-layer');
    const layer = markup.slice(start, markup.indexOf('</section>', start));
    expect(layer.match(/<a /gu)).toHaveLength(1);
    expect(layer).not.toContain('tabindex');
    expect(layer).not.toContain('<button');
  });

  it.each<Kind>(['selo', 'estrela'])('spins the %s only when asked', (kind) => {
    expect(only(drawn(kind, { spin: true }))).toContain('data-spin="true"');
    expect(only(drawn(kind))).not.toContain('data-spin');
  });
});

describe('free element motion', () => {
  it('reuses the part timing and wakes the section', () => {
    const section = withFree([element('texto', { animation: RISE })]);
    expect(sectionMotion(section, 50).moving).toBe(true);
    expect(sectionMotion(withFree([element('texto')]), 50).moving).toBe(false);
    expect(styleOf(only(page([element('texto', { animation: RISE })])))).toMatchObject({
      '--mb-run':
        'mb-in-zoomin 700ms cubic-bezier(.2,.7,.2,1) backwards, none 3.600s ease-in-out infinite',
      '--mb-wait': '0ms',
      '--mb-hold': '700ms',
    });
  });

  it('marks a glowing element so the glow and the hover add up', () => {
    const glowing = element('imagem', { animation: { ...RISE, loop: 'brilhar', hover: 'brilho' } });
    const box = only(page([glowing]));
    expect(box).toContain('data-glow="true"');
    expect(box).toContain('data-hover="brilho"');
  });

  it.each(FREE_HOVERS)('passes the %s hover of images and buttons', (hover) => {
    for (const kind of ['imagem', 'botao'] as const) {
      const box = only(drawn(kind, { animation: { ...RISE, hover } }));
      if (hover === 'nenhum') expect(box).not.toContain('data-hover');
      else expect(box).toContain(`data-hover="${hover}"`);
    }
  });

  it('animates only when the visitor allows motion', () => {
    const allowed = mediaBlock('@media (prefers-reduced-motion: no-preference) {');
    expect(allowed.slice(0, allowed.indexOf('animation: var(--mb-run'))).toContain('.mb-free');
    expect(allowed).toContain('.mb-free[data-spin] > .mb-free-body');
    expect(allowed).toContain("[data-kind='estrela'][data-spin]");
    expect(styles.split('.mb-free[data-spin]')).toHaveLength(2);
    expect(styles.split('mb-loop-girar 12s')).toHaveLength(2);
    const moving = mediaBlock(
      '@media (prefers-reduced-motion: no-preference) and (hover: hover) {',
    );
    expect(moving).toContain(".mb-free[data-hover='crescer']:hover");
    expect(moving).toContain('.mb-free[data-hover] {');
  });

  it('keeps the section button hovers off the free buttons', () => {
    const hovers = styles.match(/\.mb-section\[data-hover-botoes[^\]]*\][^,{]*/gu) ?? [];
    expect(hovers.length).toBeGreaterThan(0);
    for (const selector of hovers) expect(selector).toContain('.mb-inner .mb-button');
  });

  it('turns the rotation on the body, so entrances and hovers keep their transform', () => {
    expect(ruleFor('.mb-free-body')).toContain('transform: rotate(var(--mb-free-rot, 0deg))');
    expect(ruleFor('.mb-free')).not.toContain('transform');
  });

  it('shows every free element when printing', () => {
    const print = mediaBlock('@media print {');
    expect(print).toContain('.mb-free,');
    expect(print).toContain('.mb-free-body');
    expect(print).toContain('animation: none !important');
  });

  it('keeps the pointer-following hovers of section buttons off free buttons', () => {
    expect(followSource).toContain("['data-hover-botoes', '.mb-inner .mb-button']");
  });
});

describe('free elements in every section type', () => {
  it('draws them in the hero as well', () => {
    const markup = html([withFree([element('selo')], hero), pricing]);
    expect(boxes(markup)).toHaveLength(1);
  });
});

describe('free elements in the editor', () => {
  const view = {
    hintId: 'free-hint',
    emptyImage: 'Sua imagem',
    label: (entry: { kind: string; id: string }) => `${entry.kind} ${entry.id}`,
  };
  const edited = (free: unknown[], selected: boolean, picked: string | null = null) =>
    renderToStaticMarkup(
      renderSite({ ...site, sections: [withFree(free), pricing] }, 'pt-BR', {
        selectedId: selected ? cta.id : null,
        picked: null,
        free: view,
        freePicked: picked === null ? null : { id: picked, editing: false },
      }),
    );

  it('marks every element and makes them tab stops only in the selected section', () => {
    const free = [element('forma'), element('texto')];
    const chosen = boxes(edited(free, true, 'freetexto0000'));
    expect(chosen.map((box) => /data-free-id="([^"]+)"/u.exec(box)?.[1])).toEqual([
      'freeforma0000',
      'freetexto0000',
    ]);
    expect(chosen.every((box) => box.includes('tabindex="0"'))).toBe(true);
    expect(chosen.every((box) => box.includes('aria-describedby="free-hint"'))).toBe(true);
    expect(chosen[0]).toContain('aria-label="forma freeforma0000"');
    expect(chosen[0]).not.toContain('aria-hidden');
    expect(chosen[1]).toContain('data-free-picked="true"');
    const other = boxes(edited(free, false));
    expect(other.some((box) => box.includes('tabindex'))).toBe(false);
    expect(other.some((box) => box.includes('data-free-picked'))).toBe(false);
  });

  it('shows an empty image frame and a button without a link only in the editor', () => {
    const free = [
      element('imagem', { image: undefined }),
      element('botao', { targetSectionId: 'missing0000001', text: 'Sem destino' }),
    ];
    const markup = edited(free, true);
    expect(markup).toContain('<span class="mb-free-body mb-free-empty">Sua imagem</span>');
    expect(markup).toMatch(/<span class="mb-button"[^>]*>Sem destino<\/span>/u);
    expect(markup).not.toMatch(/<a [^>]*>Sem destino/u);
    expect(boxes(html([withFree(free), pricing]))).toHaveLength(0);
  });

  it('lets the editor grab elements without following links', () => {
    expect(ruleFor('.mb-free[data-free-id]')).toContain('pointer-events: auto');
    expect(ruleFor('.mb-free[data-free-id] .mb-button')).toContain('pointer-events: none');
  });
});

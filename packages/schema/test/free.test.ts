import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { FREE_KINDS, freeForm, LIMITS, ownsImageKeys, siteSchema } from '../src/index.ts';

const KEY = 'sites/site-1/img/freephoto01.webp';

const RISE = { entrance: 'zoomin', duration: 700, delay: 0, easing: 'suave', loop: 'nenhuma' };

const place = { x: 58, y: 70, w: 200, rot: 0, z: 1, opacity: 100 };

const SAMPLES: Record<(typeof FREE_KINDS)[number], Record<string, unknown>> = {
  imagem: {
    ...place,
    id: 'freeimg001',
    kind: 'imagem',
    image: { key: KEY, alt: 'Equipe' },
    corners: 'suave',
    frame: 'sombra',
    animation: { ...RISE, hover: 'crescer' },
  },
  texto: {
    ...place,
    id: 'freetxt001',
    kind: 'texto',
    text: 'Seu texto aqui',
    size: 'g',
    font: 'titulos',
    weight: 'forte',
    animation: RISE,
  },
  botao: {
    ...place,
    id: 'freebtn001',
    kind: 'botao',
    text: 'Clique aqui',
    targetSectionId: 'pricing0001',
    size: 'm',
  },
  selo: { ...place, id: 'freebdg001', kind: 'selo', text: 'NOVO', rot: -10, spin: false },
  forma: { ...place, id: 'freeshp001', kind: 'forma', shape: 'bolha', glow: true },
  estrela: { ...place, id: 'freestr001', kind: 'estrela', color: '#ffcc00', spin: true },
};

type Kind = keyof typeof SAMPLES;

const sample = (kind: Kind, change: Record<string, unknown> = {}) => ({
  ...SAMPLES[kind],
  ...change,
});

const siteWithFree = (free: unknown[], index = 0) => ({
  ...example,
  sections: example.sections.map((section, at) => (at === index ? { ...section, free } : section)),
});

const accepts = (...free: unknown[]) => siteSchema.safeParse(siteWithFree(free)).success;

const many = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    sample('forma', { id: `shape${String(index).padStart(6, '0')}` }),
  );

describe('free elements', () => {
  it('keeps existing sites without free elements valid', () => {
    expect(siteSchema.safeParse(example).success).toBe(true);
  });

  it.each(FREE_KINDS)('accepts a %s element', (kind) => {
    expect(accepts(sample(kind))).toBe(true);
  });

  it('accepts one of each kind in every section type', () => {
    const all = FREE_KINDS.map((kind) => sample(kind));
    for (const index of example.sections.keys()) {
      expect(siteSchema.safeParse(siteWithFree(all, index)).success).toBe(true);
    }
  });

  it.each<[string, number, number]>([
    ['x', 0, LIMITS.freeX],
    ['y', 0, LIMITS.freeY],
    ['w', LIMITS.freeWidthMin, LIMITS.freeWidth],
    ['rot', -LIMITS.freeRotation, LIMITS.freeRotation],
    ['z', 0, LIMITS.freeLayer],
  ])('keeps %s between %i and %i whole numbers', (field, min, max) => {
    const at = (value: unknown) => accepts(sample('forma', { [field]: value }));
    expect(at(min)).toBe(true);
    expect(at(max)).toBe(true);
    for (const value of [min - 1, max + 1, min + 0.5, Number.NaN, Infinity, String(min), null]) {
      expect(at(value)).toBe(false);
    }
  });

  it('takes only the listed opacities', () => {
    for (const opacity of [100, 75, 50, 25]) {
      expect(accepts(sample('texto', { opacity }))).toBe(true);
    }
    for (const opacity of [0, 1, 0.5, 60, '100']) {
      expect(accepts(sample('texto', { opacity }))).toBe(false);
    }
  });

  it.each<[Kind, string, unknown]>([
    ['imagem', 'kind', 'video'],
    ['imagem', 'corners', 'oval'],
    ['imagem', 'frame', 'neon'],
    ['texto', 'size', 'xg'],
    ['texto', 'font', 'Caveat'],
    ['texto', 'weight', 'bold'],
    ['botao', 'size', 'gg'],
    ['forma', 'shape', 'triangulo'],
    ['forma', 'glow', 'yes'],
    ['selo', 'spin', 1],
  ])('rejects the %s value %s = %j', (kind, field, value) => {
    expect(accepts(sample(kind, { [field]: value }))).toBe(false);
  });

  it.each<[Kind, string, unknown]>([
    ['imagem', 'src', 'https://example.com/a.webp'],
    ['imagem', 'color', '#FFFFFF'],
    ['texto', 'html', '<b>x</b>'],
    ['texto', 'shape', 'bolha'],
    ['botao', 'url', 'https://example.com'],
    ['botao', 'style', 'color:red'],
    ['selo', 'glow', true],
    ['forma', 'text', 'x'],
    ['estrela', 'image', { key: KEY, alt: '' }],
  ])('rejects a %s element with the field %s', (kind, field, value) => {
    expect(accepts(sample(kind, { [field]: value }))).toBe(false);
  });

  it('requires every field of the kind', () => {
    for (const kind of FREE_KINDS) {
      const required = Object.keys(SAMPLES[kind]).filter(
        (field) => !['image', 'animation', 'color', 'targetSectionId'].includes(field),
      );
      for (const field of required) {
        expect(accepts(sample(kind, { [field]: undefined }))).toBe(false);
      }
    }
  });

  it('keeps the text plain and within its length', () => {
    const text = (kind: Kind, value: string) => accepts(sample(kind, { text: value }));
    expect(text('texto', 'a'.repeat(LIMITS.freeText))).toBe(true);
    expect(text('texto', 'a'.repeat(LIMITS.freeText + 1))).toBe(false);
    expect(text('texto', 'linha um\nlinha dois')).toBe(true);
    expect(text('texto', '<script>alert(1)</script>')).toBe(true);
    expect(text('texto', '   ')).toBe(false);
    expect(text('selo', 'a'.repeat(LIMITS.freeBadge))).toBe(true);
    expect(text('selo', 'a'.repeat(LIMITS.freeBadge + 1))).toBe(false);
    expect(text('selo', 'NO\nVO')).toBe(false);
    expect(text('botao', 'a'.repeat(LIMITS.buttonText + 1))).toBe(false);
    expect(text('botao', '')).toBe(false);
  });

  it('takes the color as hex, stored in uppercase, or leaves it automatic', () => {
    const parsed = siteSchema.parse(siteWithFree([sample('estrela')]));
    expect(parsed.sections[0]?.free[0]).toMatchObject({ color: '#FFCC00' });
    expect(accepts(sample('forma', { color: undefined }))).toBe(true);
    for (const color of ['red', '#fff', '#12345g', 'url(x)', '']) {
      expect(accepts(sample('texto', { color }))).toBe(false);
    }
  });

  it('links a button only to a section of the page', () => {
    expect(accepts(sample('botao', { targetSectionId: undefined }))).toBe(true);
    expect(accepts(sample('botao', { targetSectionId: 'missing000' }))).toBe(false);
    expect(accepts(sample('botao', { targetSectionId: 'javascript:alert(1)' }))).toBe(false);
  });

  it('takes an image only as a key of the site storage, with a plain description', () => {
    const image = (value: unknown) => accepts(sample('imagem', { image: value }));
    expect(image(undefined)).toBe(true);
    expect(image({ key: KEY, alt: '' })).toBe(true);
    expect(image({ key: KEY, alt: 'a'.repeat(LIMITS.imageAlt) })).toBe(true);
    for (const value of [
      { key: KEY, alt: 'a'.repeat(LIMITS.imageAlt + 1) },
      { key: 'https://example.com/a.webp', alt: '' },
      { key: KEY.replace('webp', 'svg'), alt: '' },
      { key: 'sites/site-1/img/../x.webp', alt: '' },
      { key: KEY },
      { key: KEY, alt: '', src: 'x' },
    ]) {
      expect(image(value)).toBe(false);
    }
  });

  it('counts free images as images of the site', () => {
    const site = (owner: string) =>
      siteSchema.parse(
        siteWithFree(
          [sample('imagem', { image: { key: `sites/${owner}/img/freephoto01.webp`, alt: '' } })],
          3,
        ),
      );
    expect(ownsImageKeys(site('site-1'), 'site-1')).toBe(true);
    expect(ownsImageKeys(site('site-2'), 'site-1')).toBe(false);
  });

  it('animates with the part timing, and hovers only images and buttons', () => {
    expect(accepts(sample('texto', { animation: undefined }))).toBe(true);
    expect(accepts(sample('botao', { animation: { ...RISE, hover: 'brilho' } }))).toBe(true);
    for (const [kind, animation] of [
      ['texto', { ...RISE, hover: 'crescer' }],
      ['imagem', RISE],
      ['imagem', { ...RISE, hover: 'magnetico' }],
      ['texto', { ...RISE, entrance: 'explodir' }],
      ['texto', { ...RISE, duration: LIMITS.animationDuration + 1 }],
      ['texto', { ...RISE, delay: -1 }],
      ['texto', { ...RISE, stagger: 90 }],
    ] as const) {
      expect(accepts(sample(kind, { animation }))).toBe(false);
    }
  });

  it('keeps ids unique within a section, not across sections', () => {
    const shape = sample('forma');
    expect(accepts(shape, sample('estrela', { id: shape.id }))).toBe(false);
    expect(accepts(sample('forma', { id: 'short' }))).toBe(false);
    const twice = siteWithFree([shape], 0);
    const site = {
      ...twice,
      sections: twice.sections.map((section, index) =>
        index === 1 ? { ...section, free: [shape] } : section,
      ),
    };
    expect(siteSchema.safeParse(site).success).toBe(true);
  });

  it('limits the elements of a section', () => {
    expect(accepts(...many(LIMITS.freePerSection))).toBe(true);
    expect(accepts(...many(LIMITS.freePerSection + 1))).toBe(false);
  });

  it('limits the elements of a site', () => {
    const full = LIMITS.freePerSite / LIMITS.freePerSection;
    const site = (extra: number) => ({
      ...example,
      sections: example.sections.map((section, index) => {
        if (index < full) return { ...section, free: many(LIMITS.freePerSection) };
        return index === full ? { ...section, free: many(extra) } : section;
      }),
    });
    expect(siteSchema.safeParse(site(0)).success).toBe(true);
    expect(siteSchema.safeParse(site(1)).success).toBe(false);
  });
});

describe('free element text rules', () => {
  it('reads the length of every text from the schema', () => {
    expect(freeForm('texto')).toEqual([
      { path: ['text'], min: 1, max: LIMITS.freeText, multiline: true },
    ]);
    expect(freeForm('selo')).toEqual([
      { path: ['text'], min: 1, max: LIMITS.freeBadge, multiline: false },
    ]);
    expect(freeForm('botao')).toEqual([
      { path: ['text'], min: 1, max: LIMITS.buttonText, multiline: false },
    ]);
    expect(freeForm('imagem')).toEqual([
      { path: ['image', 'alt'], min: 0, max: LIMITS.imageAlt, multiline: false },
    ]);
    expect(freeForm('forma')).toEqual([]);
    expect(freeForm('estrela')).toEqual([]);
  });
});

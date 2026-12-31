import { FREE_KINDS, LIMITS, ownsImageKeys, siteSchema, type Site } from '@marea/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  addFree,
  addImages,
  duplicateFree,
  freeAt,
  freeCount,
  freeAtEdge,
  freeHovers,
  freeMotionOf,
  freshFreeId,
  layerFree,
  newFree,
  removeFree,
  roomForFree,
  setFreeMotion,
  updateFree,
  type Free,
} from './free-ops.ts';
import { lowestTop, renderedLeft, spotAt, stepSpot, widthAt } from './free-place.ts';
import { editSection } from '../shared/index.ts';

const site = defaultSite('Loja', 'pt-BR');
const HERO = 'hero000001';

const sectionOf = (value: Site, id = HERO) => {
  const found = value.sections.find((section) => section.id === id);
  if (!found) throw new Error('missing section');
  return found;
};

const placed = (value: Site, kind: Free['kind'] = 'texto', id = HERO) =>
  addFree(value, id, newFree(kind, sectionOf(value, id), 'pt-BR'));

function filled(value: Site, id: string, count: number) {
  let next = value;
  for (let index = 0; index < count; index += 1) next = placed(next, 'forma', id);
  return next;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('new free elements', () => {
  it.each(FREE_KINDS)('creates a valid %s with the mockup defaults', (kind) => {
    const next = placed(site, kind);
    const [element] = sectionOf(next).free;

    expect(siteSchema.safeParse(next).success).toBe(true);
    expect(element).toMatchObject({ kind, x: 580, y: 70, z: 1, opacity: 100 });
    expect(element?.rot).toBe(kind === 'selo' ? -10 : 0);
    expect(element?.animation).toMatchObject({ entrance: 'zoomin', duration: 700, delay: 0 });
  });

  it('writes the default texts in the language of the site', () => {
    const english = defaultSite('Shop', 'en');
    const words = ['texto', 'botao', 'selo'].map(
      (kind) => newFree(kind as Free['kind'], sectionOf(english), 'en') as { text: string },
    );

    expect(words.map((entry) => entry.text)).toEqual(['Your text here', 'Click here', 'NEW']);
  });

  it('starts on the top layer and never repeats an id in the section', () => {
    const one = placed(site);
    const [first] = freeIds(one);
    if (!first) throw new Error('no element');
    const section = sectionOf(updateFree(one, first, { z: 7 }));
    const taken = first.id;
    vi.spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce(
        `${taken.slice(0, 8)}-${taken.slice(8, 12)}-${taken.slice(12, 16)}-0000-000000000000`,
      )
      .mockReturnValueOnce('abcdef12-3456-7890-abcd-ef1234567890');

    expect(freshFreeId(section)).toBe('abcdef1234567890');
    expect(newFree('forma', section, 'pt-BR').z).toBe(7);
  });
});

function freeIds(value: Site) {
  return sectionOf(value).free.map((element) => ({ sectionId: HERO, id: element.id }));
}

describe('free element limits', () => {
  it('stops at the limit of a section', () => {
    const full = filled(site, HERO, LIMITS.freePerSection);

    expect(sectionOf(full).free).toHaveLength(LIMITS.freePerSection);
    expect(roomForFree(full, HERO)).toBe('section');
    expect(placed(full)).toBe(full);
    expect(duplicateFree(full, freeIds(full)[0] ?? { sectionId: HERO, id: '' }, 'copy000001')).toBe(
      full,
    );
  });

  it('stops at the limit of the site', () => {
    const ids = ['hero000001', 'benefits01', 'steps00001', 'pricing0001', 'faq0000001'];
    const full = ids.reduce((value, id) => filled(value, id, LIMITS.freePerSection), site);

    expect(freeCount(full)).toBe(LIMITS.freePerSite);
    expect(roomForFree(full, 'cta0000001')).toBe('site');
    expect(placed(full, 'texto', 'cta0000001')).toBe(full);
  });

  it('refuses a section that does not exist', () => {
    expect(roomForFree(site, 'missing000')).toBe('section');
  });
});

describe('free element changes', () => {
  const withText = placed(site);
  const [ref] = freeIds(withText);
  if (!ref) throw new Error('no element');

  it('duplicates below and to the right, within the limits, with a new id', () => {
    const moved = updateFree(withText, ref, { x: 990, y: LIMITS.freeY - 10 });
    const copied = duplicateFree(moved, ref, 'copy000001');
    const copy = freeAt(copied, { sectionId: HERO, id: 'copy000001' });

    expect(copy).toMatchObject({ x: 900, y: LIMITS.freeY, text: 'Seu texto aqui' });
    expect(duplicateFree(withText, ref, 'copy000001')).not.toBe(withText);
    expect(
      freeAt(duplicateFree(withText, ref, 'copy000001'), { sectionId: HERO, id: 'copy000001' }),
    ).toMatchObject({ x: 620, y: 94 });
  });

  it('removes only the chosen element', () => {
    const two = placed(withText, 'forma');

    expect(sectionOf(removeFree(two, ref)).free.map((element) => element.kind)).toEqual(['forma']);
    expect(removeFree(two, { sectionId: HERO, id: 'missing000' })).toBe(two);
  });

  it.each([
    ['a width below the minimum', { w: LIMITS.freeWidthMin - 1 }],
    ['a width above the maximum', { w: LIMITS.freeWidth + 1 }],
    ['a turn past the limit', { rot: LIMITS.freeRotation + 1 }],
    ['an opacity off the steps', { opacity: 30 }],
    ['a layer past the top', { z: LIMITS.freeLayer + 1 }],
    ['a place past the right edge', { x: LIMITS.freeX + 1 }],
    ['a place below the limit', { y: LIMITS.freeY + 1 }],
    ['a fractional place', { x: 10.5 }],
    ['an empty text', { text: '   ' }],
    ['a text over the limit', { text: 'a'.repeat(LIMITS.freeText + 1) }],
    ['an unknown field', { html: '<b>' }],
    ['a field of another kind', { shape: 'anel' }],
    ['an invalid color', { color: 'red' }],
  ])('ignores %s', (_case, patch) => {
    expect(updateFree(withText, ref, patch)).toBe(withText);
  });

  it('keeps the same object when nothing changes', () => {
    expect(updateFree(withText, ref, { x: 580 })).toBe(withText);
  });

  it('clears a chosen color back to automatic', () => {
    const tinted = updateFree(withText, ref, { color: '#abcdef' });

    expect(freeAt(tinted, ref)).toMatchObject({ color: '#ABCDEF' });
    expect(freeAt(updateFree(tinted, ref, { color: undefined }), ref)).not.toHaveProperty('color');
  });

  it('links a button only to a section of the page', () => {
    const withButton = placed(site, 'botao');
    const [button] = freeIds(withButton);
    if (!button) throw new Error('no button');

    expect(
      freeAt(updateFree(withButton, button, { targetSectionId: 'faq0000001' }), button),
    ).toMatchObject({
      targetSectionId: 'faq0000001',
    });
    expect(updateFree(withButton, button, { targetSectionId: 'missing000' })).toBe(withButton);
  });

  it('keeps an image key of another site out of a saved site', () => {
    const withImage = placed(site, 'imagem');
    const [image] = freeIds(withImage);
    if (!image) throw new Error('no image');
    const foreign = updateFree(withImage, image, {
      image: { key: 'sites/another-site/img/abcdefghij12.webp', alt: '' },
    });

    expect(ownsImageKeys(foreign, 'site-1')).toBe(false);
    expect(
      ownsImageKeys(
        updateFree(withImage, image, {
          image: { key: 'sites/site-1/img/abcdefghij12.webp', alt: '' },
        }),
        'site-1',
      ),
    ).toBe(true);
  });
});

describe('free element geometry', () => {
  const bounds = {
    left: 100,
    top: 50,
    width: 200,
    height: 100,
    layerWidth: 1200,
    layerHeight: 600,
    safe: 0,
  };

  it('keeps the element inside the layer', () => {
    expect(spotAt(bounds, -40, -40)).toEqual({ x: 0, y: 0 });
    expect(spotAt(bounds, 5000, 5000)).toEqual({ x: 833, y: 500 });
    expect(spotAt(bounds, 600, 120)).toEqual({ x: 500, y: 120 });
  });

  it('never lets the top pass the limit of the format', () => {
    expect(lowestTop({ ...bounds, layerHeight: 9000 })).toBe(LIMITS.freeY);
    expect(lowestTop({ ...bounds, height: 900 })).toBe(0);
  });

  it('keeps an element wider than the layer at the left edge', () => {
    expect(spotAt({ ...bounds, width: 1300 }, 300, 0).x).toBe(0);
  });

  it('keeps the width between the minimum and the layer', () => {
    expect(widthAt(bounds, 3)).toBe(LIMITS.freeWidthMin);
    expect(widthAt(bounds, 400.4)).toBe(400);
    expect(widthAt({ ...bounds, layerWidth: 390 }, 800)).toBe(390);
    expect(widthAt({ ...bounds, layerWidth: 2000 }, 1800)).toBe(LIMITS.freeWidth);
  });

  it('turns the stored place into the drawn left edge', () => {
    expect(renderedLeft(500, 200, 1200)).toBe(600);
    expect(renderedLeft(1000, 200, 1200)).toBe(1000);
    expect(renderedLeft(500, 2000, 1200)).toBe(0);
  });

  it('keeps a button inside its safe inset and stores y below the inset', () => {
    const inset = { ...bounds, top: 76, safe: 6 };
    expect(spotAt(inset, -40, -40)).toEqual({ x: 5, y: 0 });
    expect(spotAt(inset, 5000, 5000)).toEqual({ x: 828, y: 488 });
    expect(spotAt(inset, inset.left, inset.top - 4).y).toBe(66);
    expect(widthAt({ ...inset, layerWidth: 390 }, 800)).toBe(378);
    expect(renderedLeft(0, 200, 1200, 6)).toBe(6);
    expect(renderedLeft(1000, 200, 1200, 6)).toBe(994);
  });
  it('skips a nudge that would not move the drawn element', () => {
    const inset = { ...bounds, left: 6, top: 6, safe: 6 };
    expect(stepSpot(inset, { x: -4, y: 0 })).toEqual({});
    expect(stepSpot(inset, { x: 0, y: -4 })).toEqual({});
    expect(stepSpot(inset, { x: 4, y: 0 })).toEqual({ x: 8 });
    expect(stepSpot({ ...bounds, top: 500 }, { x: 0, y: 4 })).toEqual({});
  });
});

function layered(layers: readonly number[]) {
  return editSection(filled(site, HERO, layers.length), HERO, (section) => ({
    ...section,
    free: section.free.map((element, index) => ({ ...element, z: layers[index] ?? element.z })),
  }));
}

const layersOf = (value: Site) => sectionOf(value).free.map((element) => element.z);
const refAt = (value: Site, index: number) => ({
  sectionId: HERO,
  id: sectionOf(value).free[index]?.id ?? '',
});

describe('free element layers', () => {
  it('brings an element to the front and sends it to the back', () => {
    const start = layered([1, 1, 1]);

    expect(layersOf(layerFree(start, refAt(start, 0), 'front'))).toEqual([2, 1, 1]);
    expect(layersOf(layerFree(start, refAt(start, 2), 'back'))).toEqual([1, 1, 0]);
  });

  it('keeps the same site when the element already paints on that edge', () => {
    const start = layered([1, 1, 1]);

    expect(freeAtEdge(start, refAt(start, 2), 'front')).toBe(true);
    expect(layerFree(start, refAt(start, 2), 'front')).toBe(start);
    expect(layerFree(start, refAt(start, 0), 'back')).toBe(start);
    const single = placed(site);
    expect(layerFree(single, refAt(single, 0), 'front')).toBe(single);
    expect(layerFree(start, { sectionId: HERO, id: 'missing0001' }, 'front')).toBe(start);
  });

  it('renumbers the section to 0..n-1 in paint order before passing the top layer', () => {
    const start = layered([LIMITS.freeLayer, 50, LIMITS.freeLayer]);
    const next = layerFree(start, refAt(start, 1), 'front');

    expect(layersOf(next)).toEqual([0, 2, 1]);
    expect(siteSchema.safeParse(next).success).toBe(true);
    const roomy = layered([98, 50, 97]);
    expect(layersOf(layerFree(roomy, refAt(roomy, 1), 'front'))).toEqual([98, 99, 97]);
  });

  it('renumbers before going below zero, keeping the order of the others', () => {
    const start = layered([0, 10, 0]);

    expect(layersOf(layerFree(start, refAt(start, 1), 'back'))).toEqual([1, 0, 2]);
  });
});

describe('free element motion', () => {
  it('starts still and offers hovers only to images and buttons', () => {
    const image = newFree('imagem', sectionOf(site), 'pt-BR');
    const text = { ...newFree('texto', sectionOf(site), 'pt-BR'), animation: undefined };

    expect(freeHovers('imagem')).toEqual(['nenhum', 'crescer', 'brilho']);
    expect(freeHovers('texto')).toEqual([]);
    expect(freeMotionOf(text as Free)).toEqual({
      entrance: 'nenhuma',
      duration: 0,
      delay: 0,
      easing: 'suave',
      loop: 'nenhuma',
    });
    expect(freeMotionOf(image).hover).toBe('nenhum');
  });

  it('stores a hover only where the format takes one', () => {
    const start = placed(placed(site, 'texto'), 'botao');
    const motion = {
      ...freeMotionOf(newFree('botao', sectionOf(site), 'pt-BR')),
      hover: 'brilho' as const,
    };
    const withButton = setFreeMotion(start, refAt(start, 1), motion);
    const withText = setFreeMotion(start, refAt(start, 0), motion);

    expect(sectionOf(withButton).free[1]?.animation).toMatchObject({ hover: 'brilho' });
    expect(sectionOf(withText).free[0]?.animation).not.toHaveProperty('hover');
    expect(
      sectionOf(setFreeMotion(start, refAt(start, 1), { ...motion, hover: 'elevar' })).free[1]
        ?.animation,
    ).toMatchObject({ hover: 'nenhum' });
  });
});

describe('dropped images', () => {
  const key = (index: number) =>
    `sites/site-1/img/abcdefghij${String(index).padStart(2, '0')}.webp`;
  const images = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      id: `drop${String(index).padStart(7, '0')}`,
      key: key(index),
    }));

  it('adds every image in one change, each a little lower than the last', () => {
    const next = addImages(site, HERO, images(2), { x: 100, y: 40 }, 'pt-BR');
    const free = sectionOf(next).free;

    expect(free.map((element) => [element.x, element.y])).toEqual([
      [100, 40],
      [140, 64],
    ]);
    expect(free[0]).toMatchObject({ kind: 'imagem', image: { key: key(0), alt: '' } });
  });

  it('stops at the limit of the section', () => {
    const next = addImages(
      filled(site, HERO, LIMITS.freePerSection - 1),
      HERO,
      images(3),
      { x: 0, y: 0 },
      'pt-BR',
    );

    expect(sectionOf(next).free).toHaveLength(LIMITS.freePerSection);
  });
});

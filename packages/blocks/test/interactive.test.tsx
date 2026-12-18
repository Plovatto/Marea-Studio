import { presetAnimation, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { depthOf } from '../src/card-deck.tsx';
import { fanOffset } from '../src/card-fan.tsx';
import { artShade, nearestCard, stepCard } from '../src/carousel.tsx';
import { contrast, mix, sectionPalette } from '../src/colors.ts';
import styles from '../src/styles.css?raw';
import { paletteVariables } from '../src/theme.ts';
import { cardFan, cardStack, carousel, html, tiltCards } from './fixtures.ts';

const hostile = '<script>x()</script>';

const mediaBlock = (query: string) => {
  const start = styles.indexOf(query);
  return start === -1 ? '' : styles.slice(start, styles.indexOf('\n}\n', start));
};

type Background = Parameters<typeof sectionPalette>[0];

const PAGES = ['#FFFFFF', '#000000', '#777777', '#FFF9B0', '#0B0B10', '#0D1F2B'];
const ACCENTS = ['#FFF9B0', '#000000', '#777777', '#FFFFFF', '#0E6E78', '#FF0000'];
const BACKGROUNDS: Background[] = [
  { type: 'tema' },
  { type: 'cor', color: '#000000' },
  { type: 'cor', color: '#777777' },
  { type: 'cor', color: '#FFF9B0' },
  { type: 'degrade', from: '#0E6E78', to: '#FFFFFF', angle: 90 },
  { type: 'efeito', pattern: 'pontos' },
];

describe('3D cards', () => {
  it('always tilt and draw a glare that screen readers skip', () => {
    const animation = presetAnimation('tilt_cards', 'padrao');
    const page = html([sectionSchema.parse({ ...tiltCards, animation })]);
    expect(page).toContain('data-hover-itens="inclinar"');
    expect(page).toContain('<span class="mb-glare" aria-hidden="true"></span>');
    expect(page).toContain(`data-columns="${String(tiltCards.items.length)}"`);
  });

  it('tilt and shine only on hover devices that allow motion', () => {
    expect(
      mediaBlock('@media (prefers-reduced-motion: no-preference) and (hover: hover) {'),
    ).toContain(".mb-section[data-hover-itens='inclinar'] .mb-glare {");
    expect(styles).toMatch(/\.mb-glare \{[^}]*z-index: -1;/u);
  });
});

describe('card stack', () => {
  it('keeps only the top card within reach', () => {
    const page = html([cardStack]);
    expect(page).toContain('role="region"');
    expect(page).toContain('aria-roledescription="pilha de cartões"');
    expect(page).toContain(`aria-label="${cardStack.content.title ?? ''}"`);
    expect(page.match(/ inert=""/gu)).toHaveLength(cardStack.items.length - 1);
    expect(page).toContain('data-depth="0"');
    expect(page).toContain('Arraste o cartão para o lado ←  →');
    expect(page).toContain('aria-live="polite"');
  });

  it('puts every other card behind the top one, in order', () => {
    expect([0, 1, 2, 3].map((index) => depthOf(index, 1, 4))).toEqual([3, 0, 1, 2]);
    expect(depthOf(0, 0, 1)).toBe(0);
  });

  it('names the region after the block when the title is empty', () => {
    const page = html([{ ...cardStack, content: { title: '' } }]);
    expect(page).toContain('aria-label="pilha de cartões"');
  });

  it('leaves out the cards, the hint and the announcer when the items are hidden', () => {
    const page = html([{ ...cardStack, hide: { itens: true } }]);
    expect(page).not.toContain('mb-deck');
    expect(page).not.toContain('mb-hint');
    expect(page).not.toContain('aria-live');
  });

  it('renders card texts as text', () => {
    const items = cardStack.items.map((item) => ({ ...item, text: hostile, author: hostile }));
    const page = html([{ ...cardStack, items }]);
    expect(page).not.toContain('<script>');
    expect(page).toContain('&lt;script&gt;');
  });

  it('stops the card animation when motion is reduced', () => {
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.mb-deck > \.mb-card \{\s*transition: none;/u,
    );
  });
});

describe('card fan', () => {
  it('spreads the cards around the middle', () => {
    expect([0, 1, 2].map((index) => fanOffset(index, 3))).toEqual([-1, 0, 1]);
    expect(fanOffset(0, 1)).toBe(0);
    const page = html([cardFan]);
    expect(page).toContain('--mb-gaps:2');
    expect(page).toContain('--mb-off:-1');
    expect(page).toContain('aria-label="Leque de cartas"');
    expect(page).toContain('Passe o mouse para abrir as cartas');
  });

  it('opens on hover only on hover devices and on focus everywhere', () => {
    expect(mediaBlock('@media (hover: hover) {')).toMatch(/\.mb-fan:hover \{\s*--mb-open: 1;/u);
    expect(styles).toMatch(/\.mb-fan:focus-within \{\s*--mb-open: 1;/u);
    expect(mediaBlock('@media (prefers-reduced-motion: no-preference) {')).toMatch(
      /\.mb-fan > \.mb-card \{\s*transition: transform/u,
    );
  });
});

describe('carousel', () => {
  it('is a keyboard region of numbered cards', () => {
    const page = html([carousel]);
    expect(page).toContain('aria-roledescription="carrossel"');
    expect(page).toContain('role="group" aria-roledescription="cartão" aria-label="1 de 2"');
    expect(page).toContain('<span class="mb-art" aria-hidden="true"');
    expect(page).toContain('Arraste para o lado para ver mais');
  });

  it('steps one card with the arrows and jumps with Home and End', () => {
    expect(stepCard('ArrowRight', 0, 3)).toBe(1);
    expect(stepCard('ArrowRight', 2, 3)).toBe(2);
    expect(stepCard('ArrowLeft', 0, 3)).toBe(0);
    expect(stepCard('ArrowLeft', 2, 3)).toBe(1);
    expect(stepCard('Home', 2, 3)).toBe(0);
    expect(stepCard('End', 0, 3)).toBe(2);
    expect(stepCard('Enter', 0, 3)).toBeUndefined();
  });

  it('finds the card nearest to the scroll position', () => {
    expect(nearestCard([0, 318, 636], 0)).toBe(0);
    expect(nearestCard([0, 318, 636], 200)).toBe(1);
    expect(nearestCard([0, 318, 636], 900)).toBe(2);
  });

  it('keeps the art colours valid for any number of cards', () => {
    for (let index = 0; index < 12; index += 1) {
      const share = Number.parseInt(String(artShade(index)['--mb-art-mix']), 10);
      expect(share).toBeLessThanOrEqual(100);
    }
    expect(artShade(0)).toEqual(artShade(6));
  });

  it('scrolls inside its own track so the page never scrolls sideways', () => {
    expect(styles).toMatch(/\.mb-carousel \{[^}]*overflow-x: auto;/u);
    expect(styles).toMatch(/\.mb-section \{[^}]*overflow: hidden;/u);
  });
});

describe('cards on paper and under the glare', () => {
  it.each(PAGES.flatMap((pageBg) => ACCENTS.map((accent) => [pageBg, accent] as const)))(
    'keeps every text readable on page %s with accent %s',
    (pageBg, accent) => {
      for (const background of BACKGROUNDS) {
        const palette = sectionPalette(background, pageBg, accent);
        const variables = paletteVariables(palette);
        const texts = [palette.fg, palette.muted, palette.accentText];
        const paper = String(variables['--mb-paper']);
        const lit =
          variables['--mb-shine'] === 'transparent'
            ? []
            : [...palette.stops, palette.surface, palette.tint].map((under) =>
                mix(under, '#FFFFFF', 0.35),
              );
        for (const behind of [paper, ...lit]) {
          for (const text of texts) expect(contrast(text, behind)).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it('uses white paper and a glare on a light page and dark paper without glare on a dark one', () => {
    const light = paletteVariables(sectionPalette({ type: 'tema' }, '#FFFFFF', '#0E6E78'));
    expect(light).toMatchObject({
      '--mb-paper': '#FFFFFF',
      '--mb-shine': 'rgb(255 255 255 / 35%)',
    });
    const dark = paletteVariables(sectionPalette({ type: 'tema' }, '#0D1F2B', '#0E6E78'));
    expect(dark).toMatchObject({ '--mb-paper': '#1C1B25', '--mb-shine': 'transparent' });
  });
});

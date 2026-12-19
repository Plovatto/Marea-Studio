import { MOVABLE_PARTS, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { offsetScale, sideRoom } from '../src/index.ts';
import styles from '../src/styles.css?raw';
import {
  beforeAfter,
  benefits,
  cardFan,
  cardStack,
  carousel,
  countdown,
  cta,
  gravityTags,
  hero,
  html,
  prizeWheel,
  scratchCard,
  tiltCards,
} from './fixtures.ts';

type Section = Parameters<typeof html>[0][number];

const moved = (section: Section, offsets: unknown, extra: object = {}) =>
  sectionSchema.parse({ ...section, ...extra, offsets });

const tagWith = (page: string, marker: string) => {
  const at = page.indexOf(marker);
  return page.slice(page.lastIndexOf('<', at), page.indexOf('>', at) + 1);
};

describe('moved parts', () => {
  it('draws nothing extra without offsets or with zero offsets', () => {
    expect(html([hero])).not.toContain('data-moved');
    expect(html([moved(hero, { titulo: { x: 0, y: 0 } })])).not.toContain('data-moved');
  });

  it('moves each hero part with two numbers and no other style', () => {
    const page = html([
      moved(
        hero,
        {
          selo: { x: 4, y: 8 },
          titulo: { x: 24, y: -8 },
          texto: { x: -2000, y: 2000 },
          botoes: { x: 12, y: 0 },
          midia: { x: 0, y: -40 },
        },
        { variant: 'split' },
      ),
    ]);
    expect(tagWith(page, 'class="mb-eyebrow"')).toContain(
      'data-moved="" style="--mb-dx:4;--mb-dy:8"',
    );
    expect(tagWith(page, 'class="mb-title"')).toContain(
      'data-moved="" style="--mb-dx:24;--mb-dy:-8"',
    );
    expect(tagWith(page, 'class="mb-lead"')).toContain('style="--mb-dx:-2000;--mb-dy:2000"');
    expect(tagWith(page, 'class="mb-actions"')).toContain('style="--mb-dx:12;--mb-dy:0"');
    expect(tagWith(page, 'class="mb-visual"')).toContain('style="--mb-dx:0;--mb-dy:-40"');
  });

  it('moves the heading of list and closing sections', () => {
    const page = html([
      moved(benefits, { titulo: { x: 8, y: 0 }, texto: { x: 0, y: 8 } }),
      moved(cta, { titulo: { x: -8, y: 0 } }),
    ]);
    expect(page.match(/data-moved/g)).toHaveLength(2);
    expect(tagWith(page, 'data-moved')).toContain('mb-title');
  });

  it('moves the heading of the interactive blocks and never their cards', () => {
    const blocks = [
      tiltCards,
      cardStack,
      cardFan,
      carousel,
      scratchCard,
      prizeWheel,
      gravityTags,
      beforeAfter,
      countdown,
    ];
    const page = html(
      blocks.map((section) =>
        moved(
          section,
          { titulo: { x: 8, y: 0 }, texto: { x: 0, y: 8 } },
          { content: { ...section.content, title: 'Title', subtitle: 'Text' } },
        ),
      ),
    );
    expect(page.match(/data-moved/g)).toHaveLength(blocks.length * 2);
    const still = html(blocks.map((section) => moved(section, { itens: { x: 8, y: 8 } })));
    expect(still).not.toContain('data-moved');
  });

  it('leaves the parts the editor cannot move where they are', () => {
    const page = html([
      moved(benefits, { itens: { x: 8, y: 8 } }),
      moved(cta, { botoes: { x: 8, y: 8 } }),
      moved(hero, { btn2: { x: 8, y: 8 } }),
    ]);
    expect(page).not.toContain('data-moved');
    expect(MOVABLE_PARTS.cta).not.toContain('botoes');
  });

  it('places the part with relative positioning only, scaled across on narrow pages', () => {
    const rule = styles.slice(styles.indexOf('.mb-section [data-moved]'));
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(
      /position: relative;\s+top: calc\(var\(--mb-dy, 0\) \* 1px\);\s+left: calc\(var\(--mb-dx, 0\) \* min\(1px, 100cqw \/ 1200\)\);/,
    );
    expect(offsetScale(1200)).toBe(1);
    expect(offsetScale(1600)).toBe(1);
    expect(offsetScale(390)).toBeCloseTo(0.325, 6);
  });
});

describe('sideways room on every page width', () => {
  it('keeps a part as wide as the content within the 22 px phone margin', () => {
    expect(sideRoom(1104, true, 1200)).toEqual({ min: -44, max: 44 });
  });

  it('gives a narrower centred part the room left on the narrowest phone', () => {
    expect(sideRoom(300, true, 1200)).toEqual({ min: -76, max: 76 });
    expect(sideRoom(150, true, 1200)).toEqual({ min: -318, max: 318 });
  });

  it('measures a left-aligned part from the side margin', () => {
    expect(sideRoom(300, false, 1200)).toEqual({ min: -44, max: 76 });
  });

  it('assumes the widest part on pages wider than the one being edited', () => {
    expect(sideRoom(200, true, 390)).toEqual({ min: -44, max: 44 });
  });

  it('uses the side margins drawn by the page styles', () => {
    expect(styles).toContain('padding: var(--mb-pad) 48px;');
    const phone = styles.slice(styles.indexOf('@container (width < 600px)'));
    expect(phone.slice(0, phone.indexOf('}'))).toContain('padding-inline: 22px;');
  });
});

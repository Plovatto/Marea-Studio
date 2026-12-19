import { LIMITS, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { positionAt, stepPosition } from '../src/before-after.tsx';
import {
  comparePaint,
  contrast,
  mix,
  sectionPalette,
  tagPaint,
  wheelPaint,
} from '../src/colors.ts';
import { spokenLeft, timeLeft } from '../src/countdown.tsx';
import { dropBodies, pileHeight, REST_MOVE, stepBodies, type Body } from '../src/physics.ts';
import { fairIndex, landing, pointedIndex, textEms } from '../src/prize-wheel.tsx';
import { clearedShare, COVER_INK, COVER_STOPS } from '../src/scratch-card.tsx';
import { beforeAfter, countdown, gravityTags, html, prizeWheel, scratchCard } from './fixtures.ts';
import { BACKGROUNDS, hostile, mediaBlock, PAGE_ACCENTS, styles } from './samples.ts';

const DAY = 86_400_000;

const sequence = (words: readonly number[]) => {
  let next = 0;
  return (word: Uint32Array) => {
    word[0] = words[next % words.length] ?? 0;
    next += 1;
  };
};

describe('scratch card', () => {
  it('hides the prize from screen readers under a cover and offers a key to reveal it', () => {
    const page = html([scratchCard]);
    expect(page).toContain('<span class="mb-scratch-prize" aria-hidden="true">');
    expect(page).toContain('<canvas class="mb-scratch-cover" aria-hidden="true"');
    expect(page).toContain(
      '<button type="button" class="mb-scratch-key" aria-label="Raspe para revelar"',
    );
    expect(page).toContain('Passe o mouse ou o dedo segurando para raspar, ou aperte Enter');
    expect(page).toContain('aria-live="polite"');
  });

  it('renders the prize as text', () => {
    const page = html([{ ...scratchCard, content: { ...scratchCard.content, reveal: hostile } }]);
    expect(page).not.toContain('<script>');
    expect(page).toContain('&lt;script&gt;');
  });

  it('counts the share of cleared pixels from the alpha channel', () => {
    const pixels = (clear: number, total: number) => {
      const data = new Uint8ClampedArray(total * 160).fill(255);
      for (let index = 0; index < clear; index += 1) data[index * 160 + 3] = 0;
      return data;
    };
    expect(clearedShare(pixels(0, 10))).toBe(0);
    expect(clearedShare(pixels(5, 10))).toBe(0.5);
    expect(clearedShare(pixels(6, 10))).toBeCloseTo(0.6);
    expect(clearedShare(new Uint8ClampedArray(0))).toBe(0);
  });

  it('writes the cover label readable over the middle of the cover', () => {
    const [from, middle, to] = COVER_STOPS;
    for (const at of [0.3, 0.4, 0.5, 0.6, 0.7]) {
      const under = at <= 0.5 ? mix(from, middle, at * 2) : mix(middle, to, (at - 0.5) * 2);
      expect(contrast(COVER_INK, under)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('grows with a long prize instead of clipping it', () => {
    const reveal = 'W'.repeat(LIMITS.scratchPrize);
    const page = html([
      sectionSchema.parse({ ...scratchCard, content: { ...scratchCard.content, reveal } }),
    ]);
    expect(page).toContain(reveal);
    const card = /\.mb-scratch \{[^}]*\}/u.exec(styles)?.[0] ?? '';
    expect(card).not.toContain('overflow');
    expect(styles).toMatch(/\.mb-scratch::before \{\s*padding-top: 50%;[^}]*grid-area: 1 \/ 1;/u);
    expect(styles).toMatch(/\.mb-scratch-prize \{\s*padding: 20px;\s*grid-area: 1 \/ 1;/u);
    expect(styles).toMatch(/\.mb-scratch-prize \{[^}]*overflow-wrap: anywhere;/u);
  });
});

describe('prize wheel', () => {
  it('lists every prize and draws one equal slice per prize', () => {
    const page = html([prizeWheel]);
    expect(page).toContain('<ul class="mb-wheel-disc" aria-label="Prêmios da roleta"');
    for (const item of prizeWheel.items) expect(page).toContain(item.prize);
    expect(page).toContain('0.000deg 90.000deg');
    expect(page).toContain('270.000deg 360.000deg');
    expect(page).toContain('>Girar a roleta</button>');
    expect(page).toContain('<span class="mb-wheel-pointer" aria-hidden="true">');
  });

  it('picks every prize with the same chance, retrying the uneven tail of the range', () => {
    expect(fairIndex(3, sequence([0, 1, 2, 3, 4, 5]))).toBe(0);
    expect(fairIndex(3, sequence([2 ** 32 - 1, 7]))).toBe(1);
    const hits = [0, 0, 0, 0, 0];
    for (let word = 0; word < 5000; word += 1) {
      const index = fairIndex(5, sequence([word]));
      hits[index] = (hits[index] ?? 0) + 1;
    }
    expect(hits).toEqual([1000, 1000, 1000, 1000, 1000]);
  });

  it('stops with the pointer on the drawn prize after at least five full turns', () => {
    for (let count: number = LIMITS.wheelPrizesMin; count <= LIMITS.wheelPrizes; count += 1) {
      for (let index = 0; index < count; index += 1) {
        for (const jitter of [-1, 0, 1]) {
          for (const previous of [0, 1837.5, 3600]) {
            const turn = landing(previous, index, count, jitter);
            expect(pointedIndex(turn, count)).toBe(index);
            expect(turn - previous).toBeGreaterThanOrEqual(1800);
            expect(turn - previous).toBeLessThan(2160);
          }
        }
      }
    }
  });

  it.each(PAGE_ACCENTS)(
    'keeps every prize readable on page %s with accent %s',
    (pageBg, accent) => {
      for (const background of BACKGROUNDS) {
        const palette = sectionPalette(background, pageBg, accent);
        for (const { fill, ink } of wheelPaint(palette, accent)) {
          expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it('shrinks each prize to fit its slice, never below 9 px, and only then ends it with an ellipsis', () => {
    expect(textEms('grátis')).toBeCloseTo(6 * 0.62);
    expect(textEms('10% OFF')).toBeCloseTo(4 * 0.62 + 3 * 0.74);
    expect(textEms('送料無料')).toBe(4);
    expect(textEms('경품 룰렛')).toBeCloseTo(4.62);
    expect(html([prizeWheel])).toContain(`--mb-ems:${textEms('10% OFF').toFixed(2)}`);
    expect(styles).toMatch(/\.mb-wheel-box \{[^}]*container-type: inline-size;/u);
    expect(styles).toMatch(
      /\.mb-wheel-label \{[^}]*width: 50%;[^}]*padding: 0 6px 0 34px;[^}]*font-size: max\(9px, min\(14px, \(50cqw - 46px\) \/ var\(--mb-ems\)\)\);[^}]*text-overflow: ellipsis;/u,
    );
  });

  it('spins only when motion is allowed and keeps the hub centred', () => {
    expect(mediaBlock('@media (prefers-reduced-motion: no-preference) {')).toContain(
      '.mb-wheel-disc {\n    transition: transform 4.2s',
    );
    expect(styles).not.toMatch(/^\.mb-wheel-disc \{[^}]*transition/mu);
    expect(styles).toMatch(
      /\.mb-wheel-hub \{[^}]*width: 54px;[^}]*margin: -33px 0 0 -33px;[^}]*border: 6px/u,
    );
  });
});

describe('gravity tags', () => {
  it('draws the tags as a list of text with no drag hint before the fall runs', () => {
    const page = html([gravityTags]);
    expect(page).toContain('<ul class="mb-items mb-tags">');
    expect(page.match(/<li class="mb-tag"/gu)).toHaveLength(gravityTags.items.length);
    expect(page).not.toContain('mb-hint');
    const items = gravityTags.items.map((item) => ({ ...item, text: hostile }));
    expect(html([{ ...gravityTags, items }])).not.toContain('<script>');
  });

  it.each(PAGE_ACCENTS)('keeps every tag readable on page %s with accent %s', (pageBg, accent) => {
    for (const background of BACKGROUNDS) {
      const palette = sectionPalette(background, pageBg, accent);
      for (const { fill, ink } of tagPaint(palette, accent, pageBg)) {
        expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  const pile = (sizes: readonly { w: number; h: number }[], width: number, height: number) => {
    let seed = 0.37;
    const random = () => {
      seed = (seed * 9301 + 0.49297) % 1;
      return seed;
    };
    const bodies: Body[] = dropBodies(sizes, width, random);
    let frames = 0;
    let still = 0;
    while (still < 60 && frames < 60 * 20) {
      still = stepBodies(bodies, width, height) < REST_MOVE ? still + 1 : 0;
      frames += 1;
    }
    return { bodies, frames };
  };

  it('settles the tags inside the box, side to side and on the floor', () => {
    const sizes = Array.from({ length: LIMITS.tags }, (_, index) => ({ w: 90 + index * 9, h: 58 }));
    for (const width of [276, 600, 1000]) {
      const { bodies, frames } = pile(sizes, width, Math.max(360, pileHeight(sizes, width)));
      expect(frames).toBeLessThan(60 * 20);
      for (const body of bodies) {
        expect(body.x).toBeGreaterThanOrEqual(0);
        expect(body.y).toBeGreaterThanOrEqual(0);
        expect(body.x + body.w).toBeLessThanOrEqual(width + 0.001);
      }
      expect(Math.max(...bodies.map((body) => body.y + body.h))).toBeLessThanOrEqual(
        Math.max(360, pileHeight(sizes, width)) + 0.001,
      );
    }
  });

  it('makes room for the longest tags on a narrow screen', () => {
    const sizes = Array.from({ length: LIMITS.tags }, () => ({ w: 276, h: 44 }));
    expect(pileHeight(sizes, 276)).toBeGreaterThanOrEqual(LIMITS.tags * 44);
    expect(pileHeight([{ w: 100, h: 58 }], 600)).toBe(Math.ceil(58 * 1.8));
    expect(styles).toMatch(/\.mb-tag \{[^}]*max-width: 100%;[^}]*text-overflow: ellipsis;/u);
  });

  it('only grabs the tags and blocks page scrolling on them while the fall runs', () => {
    const still = /^\.mb-tag \{[^}]*\}/mu.exec(styles)?.[0] ?? '';
    expect(still).not.toMatch(/cursor|touch-action|user-select/u);
    expect(styles).toMatch(
      /\.mb-tags\[data-physics\] > \.mb-tag \{[^}]*cursor: grab;[^}]*touch-action: none;[^}]*user-select: none;/u,
    );
  });
});

describe('before and after', () => {
  it('keeps each label on its own half so the other pane never covers it', () => {
    expect(styles).toMatch(
      /\.mb-compare-label \{[^}]*box-sizing: border-box;[^}]*max-width: calc\(50% - 18px\);[^}]*overflow-wrap: anywhere;/u,
    );
  });

  it('is a labelled slider at the stored starting position', () => {
    const page = html([beforeAfter]);
    expect(page).toContain(
      'class="mb-compare-line" role="slider" tabindex="0" aria-label="Comparar Antes e Depois" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-valuetext="50%"',
    );
    expect(page).toContain('--mb-split:50%');
    expect(page).toContain('<span class="mb-compare-knob" aria-hidden="true">↔</span>');
  });

  it('draws the uploaded images with their descriptions from the image route', () => {
    const image = (name: string, alt: string) => ({ key: `sites/site-1/img/${name}.webp`, alt });
    const content = {
      ...beforeAfter.content,
      beforeImage: image('beforephoto1', 'Sala antiga'),
      afterImage: image('afterphoto12', hostile),
    };
    const page = html([sectionSchema.parse({ ...beforeAfter, content })]);
    expect(page).toContain(
      '<img class="mb-compare-img" src="/_img/beforephoto1.webp" alt="Sala antiga"',
    );
    expect(page).toContain('alt="&lt;script&gt;x()&lt;/script&gt;"');
    expect(page.match(/data-photo=""/gu)).toHaveLength(2);
  });

  it('moves five points per arrow, twenty per page and jumps with Home and End', () => {
    expect(stepPosition('ArrowRight', 50)).toBe(55);
    expect(stepPosition('ArrowUp', 98)).toBe(100);
    expect(stepPosition('ArrowLeft', 3)).toBe(0);
    expect(stepPosition('ArrowDown', 50)).toBe(45);
    expect(stepPosition('PageUp', 50)).toBe(70);
    expect(stepPosition('PageDown', 10)).toBe(0);
    expect(stepPosition('Home', 50)).toBe(0);
    expect(stepPosition('End', 50)).toBe(100);
    expect(stepPosition('Enter', 50)).toBeUndefined();
  });

  it('turns a pointer position into a whole percentage of the box', () => {
    const box = { left: 100, width: 400 };
    expect(positionAt(100, box)).toBe(0);
    expect(positionAt(301, box)).toBe(50);
    expect(positionAt(50, box)).toBe(0);
    expect(positionAt(900, box)).toBe(100);
  });

  it.each(PAGE_ACCENTS)(
    'keeps both labels readable on page %s with accent %s',
    (pageBg, accent) => {
      for (const background of BACKGROUNDS) {
        const palette = sectionPalette(background, pageBg, accent);
        const paint = comparePaint(palette, accent);
        for (const under of [paint.shade, palette.surface]) {
          expect(contrast(paint.shadeInk, under)).toBeGreaterThanOrEqual(4.5);
        }
        for (const under of [accent, paint.gold]) {
          expect(contrast(paint.goldInk, under)).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );
});

describe('countdown', () => {
  it('waits for the clock in the browser instead of printing a time from the server', () => {
    const page = html([countdown]);
    expect(page).toContain('class="mb-items mb-countdown" role="timer"');
    expect(page.match(/<span class="mb-count-num">--<\/span>/gu)).toHaveLength(4);
    expect(page).toContain('<span class="mb-count-unit">dias</span>');
    expect(page).not.toContain('aria-label="Faltam');
  });

  it('splits the time left into whole days, hours, minutes and seconds, never below zero', () => {
    const target = '2027-01-10T12:00:00.000Z';
    const now = Date.parse(target) - (2 * DAY + 3 * 3_600_000 + 4 * 60_000 + 5_999);
    expect(timeLeft(target, now)).toMatchObject({ days: 2, hours: 3, minutes: 4, seconds: 5 });
    expect(timeLeft(target, Date.parse(target))).toMatchObject({ left: 0, days: 0, seconds: 0 });
    expect(timeLeft(target, Date.parse(target) + DAY)).toMatchObject({ left: 0, days: 0 });
    expect(timeLeft('2099-12-31T23:59:00.000Z', Date.parse('2026-01-01T00:00:00.000Z')).days).toBe(
      27_027,
    );
  });

  it('counts real elapsed time across a daylight saving change', () => {
    const before = Date.parse('2027-03-13T12:00:00.000Z');
    expect(timeLeft('2027-03-15T12:00:00.000Z', before)).toMatchObject({ days: 2, hours: 0 });
  });

  it('says the time left in words in the language of the page, down to the minute', () => {
    const left = timeLeft('2027-01-10T12:00:00.000Z', Date.parse('2027-01-03T12:00:30.000Z'));
    expect(spokenLeft('pt-BR', left)).toBe('Faltam 6 dias, 23 horas e 59 minutos');
    expect(spokenLeft('en', left)).toBe('6 days, 23 hours, and 59 minutes to go');
  });

  it('fits four boxes or wraps them, and keeps the numbers from jumping', () => {
    expect(styles).toMatch(/\.mb-countdown \{[^}]*flex-wrap: wrap;/u);
    expect(styles).toMatch(/\.mb-count-num \{[^}]*font-variant-numeric: tabular-nums;/u);
  });
});

describe('play blocks under reduced motion', () => {
  it('only animates the scratch cover and the won prize when motion is allowed', () => {
    const allowed = styles.slice(styles.indexOf('  .mb-wheel-disc {\n    transition'));
    expect(allowed).toContain('.mb-scratch-cover {\n    transition: opacity 0.6s;');
    expect(allowed).toContain('.mb-wheel-won {\n    animation: mb-pop');
    expect(styles).not.toMatch(/^\.mb-scratch-cover \{[^}]*transition/mu);
    expect(styles).not.toMatch(/^\.mb-wheel-won \{[^}]*animation/mu);
  });
});

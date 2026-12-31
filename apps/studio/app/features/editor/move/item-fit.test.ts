import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { fitRange, type Fit } from './item-fit.ts';
import { ORIGIN } from './part-move.ts';

const desktop: Fit = { scale: 1, left: 400, right: 400, top: 100, bottom: 96 };
const phone: Fit = { scale: 390 / 1200, left: 20, right: 20, top: 40, bottom: 430 };

describe('the room of an item across the page widths', () => {
  it('is the tightest room of every width, in design pixels', () => {
    const range = fitRange([desktop, phone], ORIGIN);

    expect(range.max.y).toBe(96);
    expect(range.min.y).toBe(-40);
    expect(range.min.x).toBe(-61);
    expect(range.max.x).toBe(61);
  });

  it('turns the side room of a narrow page into design pixels with the offset scale', () => {
    expect(fitRange([{ ...phone, left: 13, right: 7 }], ORIGIN).min.x).toBe(-40);
    expect(fitRange([{ ...phone, left: 13, right: 7 }], ORIGIN).max.x).toBe(21);
  });

  it('never lets the stored range pass the contract limits', () => {
    const roomy: Fit = { scale: 1, left: 9000, right: 9000, top: 9000, bottom: 9000 };

    expect(fitRange([roomy], ORIGIN)).toEqual({
      min: { x: -LIMITS.offset, y: -LIMITS.offset },
      max: { x: LIMITS.offset, y: LIMITS.offset },
    });
  });

  it('keeps a position that is already outside, so the card can be dragged back', () => {
    const range = fitRange([desktop], { x: 0, y: 300 });

    expect(range.max.y).toBe(300);
    expect(range.min.y).toBe(-100);
  });

  it('keeps the card where it is when nothing could be measured', () => {
    expect(fitRange([], { x: 5, y: 6 })).toEqual({ min: { x: 5, y: 6 }, max: { x: 5, y: 6 } });
  });
});

import { describe, expect, it } from 'vitest';
import { MODEL_CHAINS, nextQuotaReset } from '../src/index.ts';

describe('model chains', () => {
  it('runs standard tasks on Flash, then Flash-Lite, then earlier versions', () => {
    expect(MODEL_CHAINS.standard).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.1-flash-lite',
    ]);
  });

  it('runs heavy tasks only on the strongest models', () => {
    expect(MODEL_CHAINS.heavy).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
  });

  it('runs light tasks on the light models first', () => {
    expect(MODEL_CHAINS.light).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
    ]);
  });

  it('never repeats a model inside a chain', () => {
    for (const chain of Object.values(MODEL_CHAINS)) {
      expect(new Set(chain).size).toBe(chain.length);
    }
  });
});

describe('daily quota reset', () => {
  it.each([
    ['2026-12-19T15:00:00Z', '2026-12-20T08:00:00Z'],
    ['2026-12-19T08:00:00Z', '2026-12-20T08:00:00Z'],
    ['2026-12-20T07:59:59Z', '2026-12-20T08:00:00Z'],
    ['2026-07-01T12:00:00Z', '2026-07-02T07:00:00Z'],
    ['2026-03-08T09:30:00Z', '2026-03-09T07:00:00Z'],
    ['2026-11-01T08:30:00Z', '2026-11-02T08:00:00Z'],
    ['2026-12-31T20:00:00Z', '2027-01-01T08:00:00Z'],
  ])('after %s resets at the next Pacific midnight, %s', (now, reset) => {
    expect(new Date(nextQuotaReset(Date.parse(now))).toISOString()).toBe(
      new Date(reset).toISOString(),
    );
  });
});

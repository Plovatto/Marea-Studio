import { describe, expect, it } from 'vitest';
import { consumeLimit } from '../src/index.ts';
import { DB, START, useDatabase } from './setup.ts';

useDatabase();

const consume = (now: number, key = 'a') => consumeLimit(DB, { key, max: 2, windowMs: 1000, now });

describe('auth limits', () => {
  it('allows up to the maximum inside the window', async () => {
    expect([await consume(START), await consume(START), await consume(START)]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('opens a new window when the old one ends', async () => {
    await consume(START);
    await consume(START);

    expect(await consume(START + 999)).toBe(false);
    expect(await consume(START + 1000)).toBe(true);
  });

  it('counts each key on its own', async () => {
    await consume(START);
    await consume(START);

    expect(await consume(START, 'b')).toBe(true);
  });

  it('never exceeds the maximum under concurrent calls', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => consume(START)));

    expect(results.filter(Boolean)).toHaveLength(2);
  });
});

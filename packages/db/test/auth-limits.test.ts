import { describe, expect, it } from 'vitest';
import {
  consumeDailyLimit,
  consumeLimit,
  dropBinding,
  isBound,
  replaceBinding,
} from '../src/index.ts';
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

  it('stops writing once the maximum is reached', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) await consume(START);

    const row = await DB.prepare('select count from auth_limits where key = ?')
      .bind('a')
      .first<{ count: number }>();
    expect(row?.count).toBe(2);
  });

  it('never exceeds the maximum under concurrent calls', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => consume(START)));

    expect(results.filter(Boolean)).toHaveLength(2);
  });
});

describe('daily auth limits', () => {
  const day = (now: number) => consumeDailyLimit(DB, { key: 'd', max: 2, now });
  const midnight = Date.parse('2026-03-10T00:00:00Z');

  it('resets at 00:00 UTC, not 24 hours after the first call', async () => {
    const late = midnight - 60_000;
    expect([await day(late), await day(late), await day(late)]).toEqual([true, true, false]);

    expect(await day(midnight)).toBe(true);
    expect(await day(midnight)).toBe(true);
    expect(await day(midnight)).toBe(false);
  });

  it('keeps counting until the end of the UTC day', async () => {
    await day(midnight);
    await day(midnight);

    expect(await day(midnight + 23 * 3_600_000)).toBe(false);
  });
});

describe('bindings', () => {
  const bind = (token: string, now = START, scope = 's') =>
    replaceBinding(DB, { scope, token, windowMs: 1000, now });
  const bound = (token: string, now = START, scope = 's') => isBound(DB, { scope, token, now });

  it('knows a binding until its window ends', async () => {
    await bind('t');

    expect(await bound('t', START + 999)).toBe(true);
    expect(await bound('t', START + 1000)).toBe(false);
  });

  it('does not know a token that was never bound', async () => {
    await bind('t');

    expect(await bound('other')).toBe(false);
  });

  it('keeps each scope on its own', async () => {
    await bind('t');

    expect(await bound('t', START, 'other-scope')).toBe(false);
  });

  it('keeps only the latest token of a scope', async () => {
    await bind('first');
    await bind('second');

    expect([await bound('first'), await bound('second')]).toEqual([false, true]);
  });

  it('leaves the tokens of other scopes alone', async () => {
    await bind('a', START, 's');
    await bind('b', START, 'sa');
    await bind('c', START, 't');

    expect([await bound('a'), await bound('b', START, 'sa'), await bound('c', START, 't')]).toEqual(
      [true, true, true],
    );
  });

  it('forgets a dropped token and ignores a second drop', async () => {
    await bind('t');
    await dropBinding(DB, { scope: 's', token: 't' });
    await dropBinding(DB, { scope: 's', token: 't' });

    expect(await bound('t')).toBe(false);
  });
});

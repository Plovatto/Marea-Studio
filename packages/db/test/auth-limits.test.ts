import { describe, expect, it } from 'vitest';
import {
  consumeDailyLimit,
  consumeLimit,
  checkSignInCode,
  forgetSignInCode,
  storeSignInCode,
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

describe('sign-in codes', () => {
  const store = (binding: string, codeHash = 'hash', now = START, scope = 's') =>
    storeSignInCode(DB, { scope, binding, codeHash, windowMs: 1000, now });
  const check = (binding: string, codeHash = 'hash', now = START, scope = 's') =>
    checkSignInCode(DB, { scope, binding, codeHash, now });
  const rows = async () =>
    (await DB.prepare('select count(*) as total from verification').first<{ total: number }>())
      ?.total;

  it('accepts the right code once, until the window ends', async () => {
    await store('b');

    expect(await check('b', 'hash', START + 999)).toBe('ok');
    expect(await check('b')).toBe('missing');
    await store('b');
    expect(await check('b', 'hash', START + 1000)).toBe('expired');
    expect(await check('b')).toBe('missing');
    expect(await rows()).toBe(0);
  });

  it('knows nothing of a binding that never stored a code', async () => {
    await store('b');

    expect(await check('other')).toBe('missing');
    expect(await check('b', 'hash', START, 'other-scope')).toBe('missing');
  });

  it('answers wrong for another hash and allows three attempts, then drops the code', async () => {
    await store('b');

    expect([await check('b', 'no'), await check('b', 'no'), await check('b', 'no')]).toEqual([
      'wrong',
      'wrong',
      'wrong',
    ]);
    expect(await check('b')).toBe('too_many');
    expect(await check('b')).toBe('missing');
    expect(await rows()).toBe(0);
  });

  it('keeps the attempts and the code of each binding on their own', async () => {
    await store('victim', 'victim-hash');
    await store('stranger', 'stranger-hash');
    for (let attempt = 0; attempt < 3; attempt += 1) await check('stranger', 'no');
    expect(await check('stranger', 'stranger-hash')).toBe('too_many');

    expect(await check('victim', 'stranger-hash')).toBe('wrong');
    expect(await check('victim', 'victim-hash')).toBe('ok');
  });

  it('starts the attempts again when the same binding stores a new code', async () => {
    await store('b');
    await check('b', 'no');
    await check('b', 'no');
    await store('b', 'new');

    expect([await check('b', 'no'), await check('b', 'no'), await check('b', 'new')]).toEqual([
      'wrong',
      'wrong',
      'ok',
    ]);
  });

  it('forgets a code and ignores a second forget', async () => {
    await store('b');
    await forgetSignInCode(DB, { scope: 's', binding: 'b' });
    await forgetSignInCode(DB, { scope: 's', binding: 'b' });

    expect(await check('b')).toBe('missing');
  });

  it('removes expired codes of other bindings when a code is stored', async () => {
    await store('old');
    await store('fresh', 'hash', START + 2000);

    expect(await rows()).toBe(1);
  });

  it('lets only one of two parallel requests spend the code', async () => {
    await store('b');

    const results = await Promise.all([check('b'), check('b')]);

    expect(results.filter((result) => result === 'ok')).toHaveLength(1);
  });
});

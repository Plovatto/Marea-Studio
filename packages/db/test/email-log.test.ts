import { describe, expect, it } from 'vitest';
import { releaseEmail, reserveEmail } from '../src/index.ts';
import { DAY, DB, START, useDatabase } from './setup.ts';

useDatabase();

const total = async () =>
  (await DB.prepare('select count(*) as total from email_log').first<{ total: number }>())?.total;

describe('email log', () => {
  it('reserves slots up to the daily maximum and then refuses', async () => {
    const input = { kind: 'invitation', max: 2, now: START + 1000 } as const;
    expect(await reserveEmail(DB, input)).toEqual(expect.any(String));
    expect(await reserveEmail(DB, input)).toEqual(expect.any(String));
    expect(await reserveEmail(DB, input)).toBeNull();
    expect(await total()).toBe(2);
  });

  it('counts login codes against the same day', async () => {
    await reserveEmail(DB, { kind: 'login_code', max: 100, now: START + 1000 });
    const input = { kind: 'invitation', max: 1, now: START + 2000 } as const;
    expect(await reserveEmail(DB, input)).toBeNull();
  });

  it('starts a new count on the next UTC day', async () => {
    await reserveEmail(DB, { kind: 'login_code', max: 100, now: START + 1000 });
    const input = { kind: 'invitation', max: 1, now: START + DAY + 1000 } as const;
    expect(await reserveEmail(DB, input)).toEqual(expect.any(String));
  });

  it('frees a reserved slot when the send fails', async () => {
    const input = { kind: 'invitation', max: 1, now: START + 1000 } as const;
    const slot = await reserveEmail(DB, input);
    expect(slot).not.toBeNull();
    await releaseEmail(DB, slot ?? '');
    expect(await reserveEmail(DB, input)).toEqual(expect.any(String));
  });
});

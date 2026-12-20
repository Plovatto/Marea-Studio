import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import {
  hasSeenKeyInvite,
  markKeyInviteSeen,
  readAiKey,
  removeAiKey,
  saveAiKey,
} from '../src/index.ts';
import { ana, bia, DB, useDatabase } from './setup.ts';

useDatabase();

const sealed = (tag: string) => `v1.${tag}.${tag}`;

describe('own Gemini key', () => {
  it('stores and reads the key of its owner only', async () => {
    await saveAiKey(ana(), { ciphertext: sealed('aaaa'), last4: 'a9F2' });
    expect(await readAiKey(ana())).toMatchObject({ ciphertext: sealed('aaaa'), last4: 'a9F2' });
    expect(await readAiKey(bia())).toBeUndefined();
  });

  it('replaces the key in place and keeps one row per user', async () => {
    await saveAiKey(ana(), { ciphertext: sealed('aaaa'), last4: 'a9F2' });
    await saveAiKey(ana(), { ciphertext: sealed('bbbb'), last4: 'b7Q1' });
    expect(await readAiKey(ana())).toMatchObject({ ciphertext: sealed('bbbb'), last4: 'b7Q1' });
    const rows = await DB.prepare('select count(*) as total from ai_user_key').first<{
      total: number;
    }>();
    expect(rows?.total).toBe(1);
  });

  it('removes only the own key and says whether something was removed', async () => {
    await saveAiKey(ana(), { ciphertext: sealed('aaaa'), last4: 'a9F2' });
    await saveAiKey(bia(), { ciphertext: sealed('cccc'), last4: 'c3D4' });
    expect(await removeAiKey(ana())).toBe(true);
    expect(await removeAiKey(ana())).toBe(false);
    expect(await readAiKey(ana())).toBeUndefined();
    expect(await readAiKey(bia())).toMatchObject({ last4: 'c3D4' });
  });

  it('rejects values that are not a sealed key or a 4 character tail', async () => {
    const bad = [
      { ciphertext: 'AIzaSyPlain', last4: 'lain' },
      { ciphertext: '', last4: 'a9F2' },
      { ciphertext: sealed('aaaa'), last4: 'abc' },
      { ciphertext: sealed('aaaa'), last4: 'abcde' },
    ];
    for (const input of bad) {
      await expect(saveAiKey(ana(), input)).rejects.toBeInstanceOf(ZodError);
    }
    await expect(
      saveAiKey(ana(), { ciphertext: sealed('aaaa'), last4: 'a9F2', extra: 1 } as never),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await readAiKey(ana())).toBeUndefined();
  });

  it('records the invitation once and per user', async () => {
    expect(await hasSeenKeyInvite(ana())).toBe(false);
    await markKeyInviteSeen(ana());
    await markKeyInviteSeen(ana());
    expect(await hasSeenKeyInvite(ana())).toBe(true);
    expect(await hasSeenKeyInvite(bia())).toBe(false);
  });
});

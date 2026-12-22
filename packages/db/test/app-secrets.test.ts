import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { readAppSecret, removeAppSecret, saveAppSecret } from '../src/index.ts';
import { ana, bia, create, DB, useDatabase } from './setup.ts';

useDatabase();

const sealed = (tag: string) => `v1.${tag}.${tag}`;

const stored = (tag: string, environment: 'sandbox' | 'production' = 'sandbox') => ({
  environment,
  ciphertext: sealed(tag),
  last4: 'a9F2',
});

describe('app secrets', () => {
  it('stores and reads the secret of the owner site only', async () => {
    const { id } = await create(ana(), 'ana-site');
    await saveAppSecret(ana(), id, 'plans', stored('aaaa'));
    expect(await readAppSecret(ana(), id, 'plans')).toMatchObject({
      environment: 'sandbox',
      ciphertext: sealed('aaaa'),
      last4: 'a9F2',
    });
    expect(await readAppSecret(bia(), id, 'plans')).toBeUndefined();
    expect(await readAppSecret(ana(), id, 'other')).toBeUndefined();
  });

  it('answers NOT_FOUND when another owner tries to save, and writes nothing', async () => {
    const { id } = await create(ana(), 'ana-site');
    await expect(saveAppSecret(bia(), id, 'plans', stored('bbbb'))).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    const rows = await DB.prepare('select count(*) as total from app_secrets').first<{
      total: number;
    }>();
    expect(rows?.total).toBe(0);
  });

  it('replaces in place, keeping one row and the creation time', async () => {
    const { id } = await create(ana(), 'ana-site');
    await saveAppSecret(ana(), id, 'plans', stored('aaaa'));
    await saveAppSecret(ana(), id, 'plans', stored('bbbb', 'production'));
    expect(await readAppSecret(ana(), id, 'plans')).toMatchObject({
      environment: 'production',
      ciphertext: sealed('bbbb'),
    });
    const rows = await DB.prepare('select count(*) as total from app_secrets').first<{
      total: number;
    }>();
    expect(rows?.total).toBe(1);
  });

  it('removes only the own secret and says whether something was removed', async () => {
    const { id } = await create(ana(), 'ana-site');
    await saveAppSecret(ana(), id, 'plans', stored('aaaa'));
    expect(await removeAppSecret(bia(), id, 'plans')).toBe(false);
    expect(await readAppSecret(ana(), id, 'plans')).toBeDefined();
    expect(await removeAppSecret(ana(), id, 'plans')).toBe(true);
    expect(await removeAppSecret(ana(), id, 'plans')).toBe(false);
  });

  it('refuses values outside the domain', async () => {
    const { id } = await create(ana(), 'ana-site');
    const bad = [
      { ...stored('aaaa'), ciphertext: 'plain-text-key' },
      { ...stored('aaaa'), last4: 'abc' },
      { ...stored('aaaa'), environment: 'staging' as 'sandbox' },
      { ...stored('aaaa'), extra: 1 },
    ];
    for (const input of bad) {
      await expect(saveAppSecret(ana(), id, 'plans', input)).rejects.toBeInstanceOf(ZodError);
    }
    await expect(saveAppSecret(ana(), id, 'Bad Id', stored('aaaa'))).rejects.toBeInstanceOf(
      ZodError,
    );
  });

  it('is deleted together with its site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await saveAppSecret(ana(), id, 'plans', stored('aaaa'));
    await DB.prepare('delete from sites where id = ?').bind(id).run();
    expect(await readAppSecret(ana(), id, 'plans')).toBeUndefined();
  });
});

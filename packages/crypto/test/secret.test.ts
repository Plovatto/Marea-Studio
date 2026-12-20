import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret } from '../src/index.ts';

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const OTHER = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));

describe('secret', () => {
  it('round-trips text, accents and emoji', async () => {
    for (const text of ['AIzaSy-test_key', 'chave ção 🔑', 'secret value']) {
      const stored = await encryptSecret(KEY, text, 'user-1');
      expect(stored).not.toContain(text);
      expect(await decryptSecret(KEY, stored, 'user-1')).toBe(text);
    }
  });

  it('never repeats the output for the same input', async () => {
    const [first, second] = await Promise.all([
      encryptSecret(KEY, 'same', 'user-1'),
      encryptSecret(KEY, 'same', 'user-1'),
    ]);
    expect(first).not.toBe(second);
  });

  it('refuses another binding, another master key and tampering', async () => {
    const stored = await encryptSecret(KEY, 'secret', 'user-1');
    expect(await decryptSecret(KEY, stored, 'user-2')).toBeNull();
    expect(await decryptSecret(OTHER, stored, 'user-1')).toBeNull();
    const [version = '', iv = '', sealed = ''] = stored.split('.');
    const flipped = `${sealed.startsWith('A') ? 'B' : 'A'}${sealed.slice(1)}`;
    expect(await decryptSecret(KEY, `${version}.${iv}.${flipped}`, 'user-1')).toBeNull();
  });

  it('refuses malformed stored values', async () => {
    for (const stored of ['', 'v1', 'v2.a.b', 'v1.!!.??', 'v1.AAAA.AAAA', 'v1.a.b.c']) {
      expect(await decryptSecret(KEY, stored, 'user-1')).toBeNull();
    }
  });

  it('rejects a master key that is not 32 bytes of base64', async () => {
    await expect(encryptSecret('short', 'x', 'u')).rejects.toThrow();
    const sixteen = btoa(String.fromCharCode(...new Uint8Array(16)));
    await expect(encryptSecret(sixteen, 'x', 'u')).rejects.toThrow();
  });
});

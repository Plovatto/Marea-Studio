import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { keyStatus, resolveGeminiKey } from '../app/ai/key.server.ts';
import { loadEditor } from '../app/sites/draft.server.ts';
import {
  createOwnedSite as owner,
  DB,
  errorOf,
  get,
  outside,
  post,
  signInByCode,
  useApp,
} from './setup.ts';

useApp();

const KEY = `AIza${'a'.repeat(31)}a9F2`;
const OTHER_KEY = `AIza${'b'.repeat(31)}b7Q1`;
const settings = env as unknown as Record<string, string>;

const connect = (cookie: string, apiKey: string) => post('/ia/chave', { apiKey }, { cookie });

const stored = () =>
  DB.prepare('select user_id, ciphertext, last4 from ai_user_key').all<{
    user_id: string;
    ciphertext: string;
    last4: string;
  }>();

const withSetting = async (name: string, value: string, run: () => Promise<void>) => {
  const before = settings[name] ?? '';
  settings[name] = value;
  try {
    await run();
  } finally {
    settings[name] = before;
  }
};

const userId = async (email: string) =>
  (await DB.prepare('select id from user where email = ?').bind(email).first<{ id: string }>())
    ?.id ?? '';

describe('own Gemini key', () => {
  it('tests the key, stores it sealed and shows only the last 4 characters', async () => {
    const { cookie } = await owner();

    const response = await connect(cookie, ` ${KEY} `);

    expect(response.status).toBe(302);
    expect(outside.geminiKeys).toEqual([KEY]);
    const { results } = await stored();
    expect(results).toHaveLength(1);
    expect(results[0]?.last4).toBe('a9F2');
    expect(results[0]?.ciphertext).not.toContain(KEY);
    expect(results[0]?.ciphertext).not.toContain('a'.repeat(31));
    const page = await (await get('/ia/chave', cookie)).text();
    expect(page).toContain('…a9F2');
    expect(page).not.toContain(KEY);
    expect(page).not.toContain(results[0]?.ciphertext ?? 'x');
  });

  it('refuses a malformed key without calling Google or storing anything', async () => {
    const { cookie } = await owner();

    for (const bad of ['', 'sk-123', KEY.slice(1), `${KEY}x`, 'x'.repeat(300)]) {
      const response = await connect(cookie, bad);
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe(
        bad.length > 200 ? 'request.invalid' : 'ai.key_rejected',
      );
    }
    expect(outside.geminiKeys).toEqual([]);
    expect((await stored()).results).toEqual([]);
  });

  it('refuses a key Google rejects and tells when Google is unavailable', async () => {
    const { cookie } = await owner();

    outside.gemini = 'invalid';
    const rejected = await connect(cookie, KEY);
    expect(rejected.status).toBe(400);
    expect(await errorOf(rejected)).toBe('ai.key_rejected');

    outside.gemini = 'down';
    expect(await errorOf(await connect(cookie, KEY))).toBe('ai.unavailable');
    expect((await stored()).results).toEqual([]);
  });

  it('never repeats the key in a response, even a failed one', async () => {
    const { cookie } = await owner();
    outside.gemini = 'invalid';

    const body = await (await connect(cookie, KEY)).text();

    expect(body).not.toContain(KEY);
  });

  it('replaces the key in place and removes it, twice without harm', async () => {
    const { cookie } = await owner();
    await connect(cookie, KEY);

    await connect(cookie, OTHER_KEY);
    const { results } = await stored();
    expect(results.map((row) => row.last4)).toEqual(['b7Q1']);

    expect((await post('/ia/chave', { intent: 'remove' }, { cookie })).status).toBe(302);
    expect((await post('/ia/chave', { intent: 'remove' }, { cookie })).status).toBe(302);
    expect((await stored()).results).toEqual([]);
  });

  it('keeps the old key when a replacement is refused', async () => {
    const { cookie } = await owner();
    await connect(cookie, KEY);

    outside.gemini = 'invalid';
    await connect(cookie, OTHER_KEY);

    expect((await stored()).results.map((row) => row.last4)).toEqual(['a9F2']);
  });

  it('needs a recent sign-in to connect or remove', async () => {
    const { cookie } = await owner();
    await connect(cookie, KEY);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * 60_000);

    const connectAgain = await connect(cookie, OTHER_KEY);
    const remove = await post('/ia/chave', { intent: 'remove' }, { cookie });

    expect(connectAgain.headers.get('location')).toBe('/entrar?reauth=1');
    expect(remove.headers.get('location')).toBe('/entrar?reauth=1');
    expect((await stored()).results.map((row) => row.last4)).toEqual(['a9F2']);
  });

  it('refuses a post from another origin and a visitor without session', async () => {
    const { cookie } = await owner();

    const foreign = await post(
      '/ia/chave',
      { apiKey: KEY },
      { cookie, origin: 'https://evil.test' },
    );
    expect(foreign.status).toBeGreaterThanOrEqual(400);
    expect((await stored()).results).toEqual([]);
    expect((await post('/ia/chave', { apiKey: KEY })).headers.get('location')).toBe('/entrar');
    expect((await get('/ia/chave')).headers.get('location')).toBe('/entrar');
    expect(outside.geminiKeys).toEqual([]);
  });

  it('cannot be read, used or removed from another account', async () => {
    const ana = await owner('ana@example.com', 'loja');
    await connect(ana.cookie, KEY);
    const bia = await signInByCode('bia@example.com');
    const [anaId, biaId] = [await userId('ana@example.com'), await userId('bia@example.com')];

    expect(await keyStatus(biaId)).toEqual({ connected: false });
    expect(await resolveGeminiKey(biaId)).toBeNull();
    expect(await (await get('/ia/chave', bia)).text()).not.toContain('…a9F2');
    await post('/ia/chave', { intent: 'remove' }, { cookie: bia });
    expect(await keyStatus(anaId)).toEqual({ connected: true, last4: 'a9F2' });
    expect(await resolveGeminiKey(anaId)).toEqual({ apiKey: KEY, source: 'own' });
  });

  it('does not open a copied ciphertext under another account', async () => {
    const ana = await owner('ana@example.com', 'loja');
    await connect(ana.cookie, KEY);
    await signInByCode('bia@example.com');
    const [anaId, biaId] = [await userId('ana@example.com'), await userId('bia@example.com')];
    await DB.prepare(
      'insert into ai_user_key (user_id, ciphertext, last4, created_at, updated_at) select ?, ciphertext, last4, 1, 1 from ai_user_key where user_id = ?',
    )
      .bind(biaId, anaId)
      .run();

    expect(await resolveGeminiKey(biaId)).toBeNull();
  });

  it('uses the own key first and the platform key otherwise', async () => {
    const { cookie } = await owner();
    const id = await userId('ana@example.com');

    await withSetting('GEMINI_API_KEY', 'platform-key', async () => {
      expect(await resolveGeminiKey(id)).toEqual({ apiKey: 'platform-key', source: 'platform' });
      await connect(cookie, KEY);
      expect(await resolveGeminiKey(id)).toEqual({ apiKey: KEY, source: 'own' });
    });
    expect(await resolveGeminiKey(id)).toEqual({ apiKey: KEY, source: 'own' });
    await post('/ia/chave', { intent: 'remove' }, { cookie });
    expect(await resolveGeminiKey(id)).toBeNull();
  });

  it('refuses to connect when the master key is missing or malformed', async () => {
    const { cookie } = await owner();

    for (const value of ['', 'not-a-key']) {
      await withSetting('MASTER_ENCRYPTION_KEY', value, async () => {
        expect(await errorOf(await connect(cookie, KEY))).toBe('ai.unavailable');
      });
    }
    expect(outside.geminiKeys).toEqual([]);
    expect((await stored()).results).toEqual([]);
  });

  it('shows the invitation once, until it is dismissed or a key is connected', async () => {
    const { cookie } = await owner();
    const invitation = async () => (await (await get('/', cookie)).text()).includes('/ia/convite');

    expect(await invitation()).toBe(true);
    expect((await post('/ia/convite', {}, { cookie })).status).toBe(302);
    expect(await invitation()).toBe(false);
    expect((await post('/ia/convite', {}, { cookie })).status).toBe(302);

    const bia = await signInByCode('bia@example.com');
    expect((await (await get('/', bia)).text()).includes('/ia/convite')).toBe(true);
    await connect(bia, KEY);
    expect((await (await get('/', bia)).text()).includes('/ia/convite')).toBe(false);
  });

  it('tells the editor whether a key is connected', async () => {
    const { cookie, id } = await owner();
    const ana = await userId('ana@example.com');

    expect((await loadEditor(ana, id)).aiKeyConnected).toBe(false);
    await connect(cookie, KEY);
    expect((await loadEditor(ana, id)).aiKeyConnected).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import {
  createOwnedSite as owner,
  DB,
  errorOf,
  jsonErrorOf,
  outside,
  post,
  postBody,
  withApp,
  userId,
} from './setup.ts';
import { creditsUsed, OWN_KEY, runCount, withPlatformKey } from './ai-support.ts';

withApp();

const CALL = { name: 'set_meta', args: { title: 'Padaria Lua' } };

const answering = (...calls: object[]) => ({
  candidates: [{ content: { parts: calls.map((functionCall) => ({ functionCall })) } }],
});

const requestId = (number: number) => `request-${String(number).padStart(4, '0')}`;

const ask = (cookie: string, siteId: string, number = 1) =>
  postBody(
    `/editar/${siteId}/assistente`,
    cookie,
    JSON.stringify({ requestId: requestId(number), rev: 1, message: 'Mude o título' }),
  );

const create = (cookie: string, siteId: string, number = 1) =>
  postBody(
    `/editar/${siteId}/comecar/criar`,
    cookie,
    JSON.stringify({
      requestId: requestId(number),
      description: 'Padaria artesanal com pães naturais',
    }),
  );

const connect = (cookie: string, apiKey = OWN_KEY) => post('/ia/chave', { apiKey }, { cookie });

async function spendLimit(kind: 'minute' | 'hour', count: number, expiresAt?: number) {
  await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
    .bind(`ai:${kind}:${await userId('ana@example.com')}`, count, expiresAt ?? Date.now() + 50_000)
    .run();
}

const limitRows = async () =>
  (
    await DB.prepare("select count(*) as total from auth_limits where key like 'ai:%'").first<{
      total: number;
    }>()
  )?.total;

describe('AI requests per account', () => {
  it.each([
    ['minute', 9],
    ['hour', 59],
  ] as const)('allows the last request of the %s and refuses the next', async (kind, spent) => {
    const { cookie, id } = await owner();
    outside.geminiReply = answering(CALL);
    await spendLimit(kind, spent);

    await withPlatformKey(async () => {
      expect((await ask(cookie, id, 1)).status).toBe(200);
      const refused = await ask(cookie, id, 2);

      expect(refused.status).toBe(429);
      expect(await jsonErrorOf(refused)).toBe('request.rate_limited');
    });

    expect(outside.geminiKeys).toHaveLength(1);
    expect(await creditsUsed()).toBe(1);
    expect(await runCount()).toBe(1);
  });

  it('counts the eleventh request of a burst as too many even with an own key', async () => {
    const { cookie, id } = await owner();
    await connect(cookie);
    outside.geminiKeys.length = 0;
    outside.geminiReply = answering(CALL);

    for (let number = 1; number <= 10; number += 1) {
      expect((await ask(cookie, id, number)).status).toBe(200);
    }
    const refused = await ask(cookie, id, 11);

    expect(await jsonErrorOf(refused)).toBe('request.rate_limited');
    expect(outside.geminiKeys).toHaveLength(10);
  });

  it('holds under parallel requests', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = answering(CALL);
    await spendLimit('minute', 8);

    await withPlatformKey(async () => {
      const answers = await Promise.all([1, 2, 3, 4, 5].map((number) => ask(cookie, id, number)));
      const limited = answers.filter((answer) => answer.status === 429);

      expect(limited).toHaveLength(3);
    });
  });

  it('shares the limit between the assistant and the whole page', async () => {
    const { cookie, id } = await owner();
    await spendLimit('minute', 10);

    await withPlatformKey(async () => {
      const refused = await create(cookie, id);

      expect(refused.status).toBe(429);
      expect(await jsonErrorOf(refused)).toBe('request.rate_limited');
    });

    expect(outside.geminiKeys).toHaveLength(0);
    expect(await runCount()).toBe(0);
  });

  it('opens again when the window ends', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = answering(CALL);
    await spendLimit('minute', 10, Date.now() - 1);

    await withPlatformKey(async () => {
      expect((await ask(cookie, id)).status).toBe(200);
    });
  });

  it('runs a refused request again, with the same id, once the window opens', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = answering(CALL);
    await spendLimit('minute', 10);

    await withPlatformKey(async () => {
      expect((await ask(cookie, id)).status).toBe(429);
      await DB.prepare("update auth_limits set expires_at = ? where key like 'ai:%'")
        .bind(Date.now() - 1)
        .run();

      expect((await ask(cookie, id)).status).toBe(200);
    });

    expect(await creditsUsed()).toBe(1);
  });

  it('replays a repeated request without spending the limit', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = answering(CALL);
    await spendLimit('minute', 9);

    await withPlatformKey(async () => {
      await ask(cookie, id);

      expect((await ask(cookie, id)).status).toBe(200);
    });
  });

  it('does not limit another account or count a site that is not the caller’s', async () => {
    const { id } = await owner();
    await spendLimit('minute', 10);
    const other = await owner('bia@example.com', 'outra');
    outside.geminiReply = answering(CALL);

    await withPlatformKey(async () => {
      const foreign = await ask(other.cookie, id, 1);
      expect(foreign.status).toBe(404);
      expect(await limitRows()).toBe(1);

      expect((await ask(other.cookie, other.id, 2)).status).toBe(200);
    });
  });
});

describe('own key connection attempts', () => {
  it('stops after ten an hour, without calling Google, and keeps the stored key', async () => {
    const { cookie } = await owner();
    for (let attempt = 1; attempt <= 10; attempt += 1) await connect(cookie);
    outside.geminiKeys.length = 0;

    const refused = await connect(cookie);

    expect(refused.status).toBe(429);
    expect(await errorOf(refused)).toBe('request.rate_limited');
    expect(outside.geminiKeys).toHaveLength(0);
  });

  it('does not count a key that never reaches Google', async () => {
    const { cookie } = await owner();
    for (let attempt = 1; attempt <= 10; attempt += 1) await connect(cookie, 'sk-123');

    expect((await connect(cookie)).status).toBe(302);
  });
});

describe('what the model may not do', () => {
  it('refuses a forbidden tool, returns the credit and leaves the draft alone', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = answering(CALL, { name: 'publish_site', args: {} });

    await withPlatformKey(async () => {
      const response = await ask(cookie, id);

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({ error: 'ai.tool_unknown', params: { refunded: 1 } });
    });

    expect(await creditsUsed()).toBe(0);
    const draft = await DB.prepare('select rev from site_drafts where site_id = ?')
      .bind(id)
      .first<{ rev: number }>();
    expect(draft?.rev).toBe(1);
  });
});

describe('own key out of quota', () => {
  it.each([
    ['the assistant', ask],
    ['the whole page', create],
  ])('says it is the own key that ran out in %s, and repeats it', async (_name, send) => {
    const { cookie, id } = await owner();
    await connect(cookie);
    outside.gemini = 'spent';

    await withPlatformKey(async () => {
      for (const response of [await send(cookie, id), await send(cookie, id)]) {
        expect(response.status).toBe(503);
        expect(await jsonErrorOf(response)).toBe('ai.own_key_exhausted');
      }
    });
  });

  it('keeps the general message for the shared key', async () => {
    const { cookie, id } = await owner();
    outside.gemini = 'spent';

    await withPlatformKey(async () => {
      expect(await jsonErrorOf(await ask(cookie, id))).toBe('ai.exhausted');
    });
  });
});

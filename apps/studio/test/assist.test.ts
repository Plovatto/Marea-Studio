import { assist, quotaDay } from '@marea/ai';
import { LIMITS } from '@marea/schema';
import { callTools, createFakeCaller } from '@marea/ai/testing';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { describe, expect, it, vi } from 'vitest';
import { defaultSite } from '../app/sites/default-site.ts';
import {
  createOwnedSite as owner,
  DB,
  jsonErrorOf,
  outside,
  post,
  postBody,
  withApp,
  userId,
} from './setup.ts';
import { creditsUsed, OWN_KEY, runCount, withPlatformKey } from './ai-support.ts';

withApp();

const ONE = 'request-0001';
const TWO = 'request-0002';
const MESSAGE = 'Mude o título da página';

const CALL = { name: 'set_meta', args: { title: 'Padaria Lua' } };

const GOOD = { candidates: [{ content: { parts: [{ functionCall: CALL }] } }] };

const ask = (cookie: string, siteId: string, overrides: Record<string, unknown> = {}) =>
  postBody(
    `/editar/${siteId}/assistente`,
    cookie,
    JSON.stringify({ requestId: ONE, rev: 1, message: MESSAGE, ...overrides }),
  );

const draftRev = async (siteId: string) =>
  (
    await DB.prepare('select rev from site_drafts where site_id = ?').bind(siteId).first<{
      rev: number;
    }>()
  )?.rev;

describe('editor assistant', () => {
  it('returns the tool calls, charges one credit and never writes the draft', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      const response = await ask(cookie, id);

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        calls: [CALL],
        reply: null,
        limited: false,
        usage: { used: 1 },
      });
    });

    expect(await creditsUsed()).toBe(1);
    expect(await draftRev(id)).toBe(1);
  });

  it('answers a question about the editor without any change, and replays it', async () => {
    const { cookie, id } = await owner();
    const talk = { answer: 'No topo da tela.', steps: ['Clique em "Publicar"'] };
    const parts = [CALL, { name: 'answer_help', args: talk }].map((functionCall) => ({
      functionCall,
    }));
    outside.geminiReply = { candidates: [{ content: { parts } }] };

    await withPlatformKey(async () => {
      for (const response of [await ask(cookie, id), await ask(cookie, id)]) {
        expect(await response.json()).toMatchObject({
          calls: [],
          talk: { kind: 'answer_help', ...talk },
          usage: { used: 1 },
        });
      }
    });

    expect(outside.geminiKeys).toHaveLength(1);
    expect(await draftRev(id)).toBe(1);
  });

  it('takes the answer to a question in its own field', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      const response = await ask(cookie, id, {
        message: 'a'.repeat(500),
        clarified: { question: 'x'.repeat(200), option: 'y'.repeat(80) },
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ calls: [CALL], usage: { used: 1 } });
    });
  });

  it('replays a repeated request without a second model call or charge', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      await ask(cookie, id);
      const again = await ask(cookie, id);

      expect(again.status).toBe(200);
      expect(await again.json()).toMatchObject({ calls: [CALL], usage: { used: 1 } });
    });

    expect(outside.geminiKeys).toHaveLength(1);
    expect(await creditsUsed()).toBe(1);
  });

  it('does not call the model again for an older answer that is no longer kept', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      await ask(cookie, id);
      await ask(cookie, id, { requestId: TWO });
      const response = await ask(cookie, id);

      expect(response.status).toBe(409);
      expect(await jsonErrorOf(response)).toBe('ai.request_conflict');
    });

    expect(outside.geminiKeys).toHaveLength(2);
    expect(await creditsUsed()).toBe(2);
  });

  it('refuses a stale page before calling the model or charging', async () => {
    const { cookie, id } = await owner();

    await withPlatformKey(async () => {
      const response = await ask(cookie, id, { rev: 2 });

      expect(response.status).toBe(409);
      expect(await jsonErrorOf(response)).toBe('ai.stale');
    });

    expect(outside.geminiKeys).toHaveLength(0);
    expect(await runCount()).toBe(0);
  });

  it.each([[{}], [{ depth: 'redesign' }]])(
    'answers not found for the site of another account %j',
    async (overrides) => {
      const { id } = await owner();
      const other = await owner('bia@example.com', 'loja-bia');

      await withPlatformKey(async () => {
        const response = await ask(other.cookie, id, overrides);

        expect(response.status).toBe(404);
        expect(await jsonErrorOf(response)).toBe('site.not_found');
      });

      expect(outside.geminiKeys).toHaveLength(0);
      expect(await runCount()).toBe(0);
    },
  );

  it('costs nothing when the models fail', async () => {
    const { cookie, id } = await owner();
    outside.gemini = 'down';

    await withPlatformKey(async () => {
      const response = await ask(cookie, id);

      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        error: 'ai.unavailable',
        params: { refunded: 1 },
      });
    });

    expect(await creditsUsed()).toBe(0);
  });

  it('refuses the request id of another action', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      await ask(cookie, id);
      const response = await postBody(
        `/editar/${id}/comecar/criar`,
        cookie,
        JSON.stringify({ requestId: ONE, description: 'Padaria artesanal em Curitiba' }),
      );

      expect(await jsonErrorOf(response)).toBe('ai.request_conflict');
    });
  });

  it('refuses the request id of another site of the same account', async () => {
    const { cookie, id } = await owner();
    await post('/?index', { name: 'Segunda', slug: 'segunda' }, { cookie });
    const second = await DB.prepare('select id from sites where slug = ?')
      .bind('segunda')
      .first<{ id: string }>();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      await ask(cookie, id);
      const response = await ask(cookie, second?.id ?? '');

      expect(response.status).toBe(409);
      expect(await jsonErrorOf(response)).toBe('ai.request_conflict');
    });

    expect(outside.geminiKeys).toHaveLength(1);
  });

  it('refuses a request over the daily quota', async () => {
    const { cookie, id } = await owner();
    await DB.prepare('insert into ai_usage (user_id, day, credits_used) values (?, ?, 1000)')
      .bind(await userId('ana@example.com'), quotaDay(Date.now()))
      .run();

    await withPlatformKey(async () => {
      const response = await ask(cookie, id);

      expect(response.status).toBe(429);
      expect(await response.json()).toMatchObject({
        error: 'ai.quota_reached',
        params: { used: 1000 },
      });
    });

    expect(outside.geminiKeys).toHaveLength(0);
  });

  it.each([[{}], [{ depth: 'redesign' }]])(
    'uses the own key without spending credits %j',
    async (overrides) => {
      const { cookie, id } = await owner();
      await post('/ia/chave', { apiKey: OWN_KEY }, { cookie });
      outside.geminiKeys.length = 0;
      outside.geminiReply = GOOD;

      const response = await ask(cookie, id, { requestId: TWO, ...overrides });

      expect(response.status).toBe(200);
      expect(outside.geminiKeys).toEqual([OWN_KEY]);
      expect(await creditsUsed()).toBe(0);
    },
  );

  it.each([
    ['a short message', { message: 'a' }],
    ['an unknown field', { site: {} }],
    ['a bad request id', { requestId: 'x' }],
    ['an answer without its question', { clarified: { option: 'A seção' } }],
    [
      'an answer to a style request',
      { style: 'buttons', clarified: { question: 'Qual?', option: 'A' } },
    ],
  ])('refuses %s', async (_name, overrides) => {
    const { cookie, id } = await owner();

    const response = await ask(cookie, id, overrides);

    expect(response.status).toBe(400);
    expect(await jsonErrorOf(response)).toBe('request.invalid');
    expect(await runCount()).toBe(0);
  });

  it('stays inside the CPU budget', async () => {
    const site = defaultSite('Loja', 'pt-BR');
    const store = {
      isExhausted: () => Promise.resolve(false),
      markExhausted: () => Promise.resolve(),
    };

    await assertCpuBudget(async () => {
      const fake = createFakeCaller({ 'gemini-3.5-flash-lite': [callTools(CALL)] });
      const result = await assist({
        site,
        message: MESSAGE,
        locale: 'pt-BR',
        call: fake.call,
        store,
      });
      expect(result.ok).toBe(true);
    });
  });

  it('stays inside the CPU budget on a full page with style calls and the repair pass', async () => {
    const base = defaultSite('Loja', 'pt-BR');
    const first = base.sections.slice(0, 4);
    const copies = Array.from({ length: LIMITS.sections - base.sections.length }).flatMap(
      (_unused, index) => {
        const source = base.sections[index % base.sections.length];
        return source ? [{ ...source, id: `copy${String(index).padStart(10, '0')}` }] : [];
      },
    );
    const site = { ...base, sections: [...base.sections, ...copies] };
    const [one = '', two = '', three = '', four = ''] = first.map((section) => section.id);
    const art = {
      tag: 'svg',
      attrs: { viewBox: '0 0 100 100' },
      children: [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 30, fill: 'accent' } }],
    };
    const drawing = (opacity: number) => ({
      name: 'add_decoration',
      args: { sectionId: four, anchor: 'behind-title', size: 30, rotation: 0, opacity, art },
    });
    const calls = (opacity: number) => [
      { name: 'apply_effect', args: { sectionId: one, effect: 'btn-neon', intensity: 'soft' } },
      { name: 'apply_effect', args: { sectionId: two, effect: 'soft-float', intensity: 'soft' } },
      { name: 'set_style', args: { sectionId: three, style: { title: { opacity: 90 } } } },
      drawing(opacity),
    ];
    const store = {
      isExhausted: () => Promise.resolve(false),
      markExhausted: () => Promise.resolve(),
    };

    await assertCpuBudget(async () => {
      const fake = createFakeCaller({
        'gemini-3.5-flash-lite': [callTools(...calls(90)), callTools(...calls(30))],
      });
      const result = await assist({
        site,
        message: MESSAGE,
        locale: 'pt-BR',
        call: fake.call,
        store,
      });
      expect(result.ok).toBe(true);
      expect(fake.calls).toHaveLength(2);
    });
  });

  it('logs nothing about the request', async () => {
    const { cookie, id } = await owner();
    const logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'log')];
    outside.gemini = 'down';

    await withPlatformKey(async () => {
      await ask(cookie, id);
    });

    expect(JSON.stringify(logs.flatMap((log) => log.mock.calls))).not.toContain(MESSAGE);
  });
});

describe('editor assistant asked for an own style', () => {
  const MADE = { name: 'create_custom_style', args: { kind: 'buttons', style: { name: 'Neon' } } };

  const items = (count: number, extra: object = {}) =>
    Array.from({ length: count }, (_, index) => ({
      id: `ownstyle0${String(index)}`,
      name: 'Neon',
      ...extra,
    }));

  async function store(siteId: string, catalogs: { buttons?: object[]; backgrounds?: object[] }) {
    const customStyles = { buttons: [], cards: [], ...catalogs };
    const styled = { ...defaultSite('Loja', 'pt-BR'), customStyles };
    await DB.prepare('update site_drafts set json = ? where site_id = ?')
      .bind(JSON.stringify(styled), siteId)
      .run();
  }

  it('answers with the creation call', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = { candidates: [{ content: { parts: [{ functionCall: MADE }] } }] };
    await store(id, { buttons: items(7) });

    await withPlatformKey(async () => {
      const response = await ask(cookie, id, { style: 'buttons' });

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ calls: [MADE], usage: { used: 1 } });
    });
  });

  it.each([
    ['buttons', items(8)],
    ['backgrounds', items(8, { background: { type: 'cor', color: '#F4E9D8' } })],
  ])('refuses a full %s catalog before calling the model or charging', async (style, list) => {
    const { cookie, id } = await owner();
    await store(id, { [style]: list });

    await withPlatformKey(async () => {
      const response = await ask(cookie, id, { style });

      expect(response.status).toBe(409);
      expect(await jsonErrorOf(response)).toBe('ai.catalog_full');
    });

    expect(outside.geminiKeys).toHaveLength(0);
    expect(await runCount()).toBe(0);
  });

  it('refuses an unknown kind', async () => {
    const { cookie, id } = await owner();

    await withPlatformKey(async () => {
      const response = await ask(cookie, id, { style: 'menus' });

      expect(response.status).toBe(400);
    });

    expect(outside.geminiKeys).toHaveLength(0);
  });
});

describe('editor assistant asked for a redesign', () => {
  it('charges the redesign weight once and replays a repeated request for free', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      const first = await ask(cookie, id, { depth: 'redesign' });
      const again = await ask(cookie, id, { depth: 'redesign' });

      expect(first.status).toBe(200);
      expect(await first.json()).toMatchObject({ calls: [CALL], usage: { used: 3 } });
      expect(again.status).toBe(200);
      expect(await again.json()).toMatchObject({ calls: [CALL], usage: { used: 3 } });
    });

    expect(outside.geminiKeys).toHaveLength(1);
    expect(await creditsUsed()).toBe(3);
  });

  it('charges one credit when no depth is sent', async () => {
    const { cookie, id } = await owner();
    outside.geminiReply = GOOD;

    await withPlatformKey(async () => {
      await ask(cookie, id, { depth: 'tweak' });
    });

    expect(await creditsUsed()).toBe(1);
  });

  it('refuses a depth that does not exist and a depth next to an own style', async () => {
    const { cookie, id } = await owner();

    await withPlatformKey(async () => {
      expect((await ask(cookie, id, { depth: 'everything' })).status).toBe(400);
      expect((await ask(cookie, id, { depth: 'redesign', style: 'buttons' })).status).toBe(400);
    });

    expect(outside.geminiKeys).toHaveLength(0);
    expect(await creditsUsed()).toBe(0);
  });
});

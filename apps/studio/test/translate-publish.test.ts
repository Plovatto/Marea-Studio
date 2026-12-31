import { batchRequestId, charsOf, quotaDay, splitBatches, translationCredits } from '@marea/ai';
import {
  collectFields,
  siteSchema,
  sourceHashOf,
  type Site,
  type SourceField,
} from '@marea/schema';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { translationRequestId } from '../app/ai/translation.server.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import { creditsUsed, OWN_KEY, withPlatformKey } from './ai-support.ts';
import {
  createOwnedSite as owner,
  DB,
  jsonErrorOf as errorOf,
  outside,
  post,
  postBody as send,
  untilGeminiHeld,
  withApp,
  userId,
} from './setup.ts';

withApp();

const { BUCKET } = env as unknown as { BUCKET: R2Bucket };

type Languages = Record<string, { state: string; reason?: string; done: number; total: number }>;

interface Published {
  rev?: number;
  languages?: Languages;
  translations?: Record<string, Record<string, unknown>>;
  published: boolean;
}

const byText = (left: string, right: string) => left.localeCompare(right);

const LONG = 'palavra '.repeat(75).trim();

const publish = (id: string, cookie: string, rev: number) =>
  send(`/editar/${id}/publicar`, cookie, JSON.stringify({ rev }));

const save = (id: string, cookie: string, value: unknown, rev: number) =>
  send(`/editar/${id}/rascunho`, cookie, JSON.stringify({ rev, site: value }));

const later = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 31_000);
};

const draftOf = async (id: string) => {
  const row = await DB.prepare('select rev, json from site_drafts where site_id = ?')
    .bind(id)
    .first<{ rev: number; json: string }>();
  return { rev: row?.rev ?? 0, site: siteSchema.parse(JSON.parse(row?.json ?? '{}')) };
};

const livePage = async (id: string) =>
  (await BUCKET.get(`sites/${id}/published.json`))?.json<Site>();

const languageObject = async (id: string, language: string) =>
  (await BUCKET.get(`sites/${id}/published/${language}.json`))?.json<Site>();

const languageKeys = async (id: string) =>
  (await BUCKET.list({ prefix: `sites/${id}/published/` })).objects.map((object) => object.key);

const liveMetadata = async (id: string) =>
  (await BUCKET.head(`sites/${id}/published.json`))?.customMetadata;

const versionCount = async () =>
  (await DB.prepare('select count(*) as total from site_versions').first<{ total: number }>())
    ?.total;

const withTranslation = (site: Site, terms: string[] = [], languages = ['fr']): Site =>
  siteSchema.parse({
    ...site,
    apps: {
      translation: { enabled: true, config: { languages, switcher: 'top', doNotTranslate: terms } },
    },
  });

const longItem = (item: object) => {
  if ('title' in item && 'text' in item) return { ...item, text: LONG };
  if ('answer' in item) return { ...item, answer: LONG };
  return item;
};

const longer = (site: Site): Site =>
  siteSchema.parse({
    ...site,
    sections: site.sections.map((section) => ({
      ...section,
      content: { ...section.content, subtitle: LONG },
      items: section.items.map(longItem),
    })),
  });

const prepare = async (change: (site: Site) => Site = (site) => site) => {
  const { cookie, id } = await owner();
  const site = change(withTranslation((await draftOf(id)).site));
  expect((await save(id, cookie, site, 1)).status).toBe(200);
  return { cookie, id, site };
};

const asked: string[][] = [];

const translating = (change: (text: string) => string = (text) => `${text} (fr)`) => {
  asked.length = 0;
  outside.geminiAnswer = (body) => {
    const request = JSON.parse(body) as { contents: { parts: { text: string }[] }[] };
    const line = request.contents[0]?.parts.find((part) => part.text.startsWith('Texts: '));
    const texts = JSON.parse(line?.text.slice('Texts: '.length) ?? '{}') as Record<string, string>;
    asked.push(Object.keys(texts));
    const answer = Object.fromEntries(
      Object.entries(texts).map(([key, text]) => [key, change(text)]),
    );
    return { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] };
  };
};

const connectKey = async (cookie: string) => {
  expect((await post('/ia/chave', { apiKey: OWN_KEY }, { cookie })).status).toBe(302);
  outside.geminiKeys.length = 0;
};

const publishing = async (id: string, cookie: string, rev: number) => {
  const box: Response[] = [];
  await withPlatformKey(async () => {
    box.push(await publish(id, cookie, rev));
  });
  const response = box.at(0);
  if (!response) throw new Error('no response');
  return response;
};

const publishedBody = async (response: Response) => response.json<Published>();

const rename = async (id: string, cookie: string) => {
  const stored = await draftOf(id);
  const renamed = { ...stored.site, meta: { ...stored.site.meta, title: 'Outra loja' } };
  expect((await save(id, cookie, renamed, stored.rev)).status).toBe(200);
  return stored.rev + 1;
};

const goOffline = async (id: string, cookie: string) => {
  const next = await rename(id, cookie);
  later();
  outside.geminiAnswer = null;
  outside.gemini = 'spent';
  return next;
};

const publishThenGoOffline = async () => {
  const { cookie, id } = await prepare();
  await connectKey(cookie);
  translating();
  await publishing(id, cookie, 2);
  return { cookie, id, next: await goOffline(id, cookie) };
};

const firstBatchId = async (siteId: string, rev: number, fields: SourceField[]) =>
  batchRequestId(await translationRequestId(siteId, rev), 'fr', 0, splitBatches(fields)[0] ?? []);

const seedCharge = async (requestId: string, credits: number) => {
  const user = await userId('ana@example.com');
  const day = quotaDay(Date.now());
  await DB.batch([
    DB.prepare(
      "insert into ai_ledger (user_id, day, request_id, action, credits, created_at) values (?, ?, ?, 'translate', ?, 1)",
    ).bind(user, day, requestId, credits),
    DB.prepare(
      'insert or replace into ai_usage (user_id, day, credits_used) values (?, ?, ?)',
    ).bind(user, day, credits),
  ]);
};

const translateRows = async () =>
  (
    await DB.prepare(
      "select request_id, credits from ai_ledger where action = 'translate' order by request_id",
    ).all<{ request_id: string; credits: number }>()
  ).results;

const fixQuota = async (quota: number, used = 0) => {
  const day = quotaDay(Date.now());
  const user = await userId('ana@example.com');
  await DB.batch([
    DB.prepare(
      'insert or replace into ai_quota_config (day, pool_credits, active_users, quota_per_user, computed_at) values (?, 2000, 0, ?, 0)',
    ).bind(day, quota),
    DB.prepare(
      'insert or replace into ai_usage (user_id, day, credits_used) values (?, ?, ?)',
    ).bind(user, day, used),
  ]);
};

describe('publish-time translation', () => {
  it('translates, charges per language, stores the work and publishes complete languages', async () => {
    const { cookie, id, site } = await prepare();
    translating();
    const fields = collectFields(site, []);
    expect(charsOf(fields)).toBeLessThan(6000);

    const response = await publishing(id, cookie, 2);

    expect(response.status).toBe(200);
    const body = await publishedBody(response);
    expect(body.rev).toBe(3);
    expect(body.languages).toEqual({
      fr: { state: 'public', done: fields.length, total: fields.length },
    });
    const stored = await draftOf(id);
    expect(stored.rev).toBe(3);
    expect(body.translations).toEqual(stored.site.translations);
    expect(Object.keys(stored.site.translations?.fr ?? {}).sort(byText)).toEqual(
      fields.map((item) => item.id).sort(byText),
    );
    const page = await livePage(id);
    expect(page?.meta.title).toBe(site.meta.title);
    expect(page?.translations).toBeUndefined();
    expect(page?.apps.translation?.enabled).toBe(true);
    const french = await languageObject(id, 'fr');
    expect(french?.meta.title).toBe(`${site.meta.title} (fr)`);
    expect(french?.i18n).toMatchObject({ main: 'fr', enabled: ['fr'], overrides: {} });
    expect(french?.translations).toBeUndefined();
    expect(french?.apps.translation).toBeUndefined();
    expect(siteSchema.safeParse(french).success).toBe(true);
    expect(await languageKeys(id)).toEqual([`sites/${id}/published/fr.json`]);
    expect(await liveMetadata(id)).toMatchObject({
      public: 'fr',
      main: site.i18n.main,
      switcher: 'top',
    });
    expect(await translateRows()).toEqual([
      {
        request_id: await firstBatchId(id, 2, fields),
        credits: translationCredits(charsOf(fields)),
      },
    ]);
    expect(await creditsUsed()).toBe(translationCredits(charsOf(fields)));
  });

  it('does not ask again for texts that did not change and resends only the changed one', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    const spent = await creditsUsed();
    later();
    const body = await publishedBody(await publishing(id, cookie, 3));
    expect(asked).toHaveLength(1);
    expect(body.languages?.fr?.state).toBe('public');
    expect(await versionCount()).toBe(1);

    const next = await rename(id, cookie);
    later();
    await publishing(id, cookie, next);

    expect(asked).toHaveLength(2);
    expect(asked[1]).toEqual(['meta.title']);
    expect((await languageObject(id, 'fr'))?.meta.title).toBe('Outra loja (fr)');
    expect(await creditsUsed()).toBe((spent ?? 0) + 1);
  });

  it('publishes the original and keeps the language pending when the own key ran out', async () => {
    const { cookie, id, site } = await prepare();
    await connectKey(cookie);
    outside.gemini = 'spent';

    const response = await publishing(id, cookie, 2);

    expect(response.status).toBe(200);
    const body = await publishedBody(response);
    expect(body.languages?.fr).toMatchObject({
      state: 'pending',
      reason: 'ai.own_key_exhausted',
      done: 0,
    });
    expect(body.rev).toBe(2);
    expect((await livePage(id))?.translations).toBeUndefined();
    expect(await languageKeys(id)).toEqual([]);
    expect((await livePage(id))?.meta.title).toBe(site.meta.title);
    expect(await creditsUsed()).toBe(0);
  });

  it('takes a public language offline when its retranslation fails', async () => {
    const { cookie, id } = await prepare();
    await connectKey(cookie);
    translating();
    await publishing(id, cookie, 2);
    expect(await languageObject(id, 'fr')).toBeDefined();
    const next = await goOffline(id, cookie);

    const body = await publishedBody(await publishing(id, cookie, next));

    expect(body.languages?.fr).toMatchObject({ state: 'offline', reason: 'ai.own_key_exhausted' });
    const page = await livePage(id);
    expect(page?.meta.title).toBe('Outra loja');
    expect(page?.translations).toBeUndefined();
    expect(await languageKeys(id)).toEqual([]);
    expect((await liveMetadata(id))?.offline).toBe('fr');
    expect((await liveMetadata(id))?.public ?? '').toBe('');
  });

  it('asks nothing when the credits of the day are spent', async () => {
    const { cookie, id } = await prepare();
    translating();
    await fixQuota(10, 10);

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.languages?.fr).toMatchObject({ state: 'pending', reason: 'ai.quota_reached' });
    expect(asked).toEqual([]);
    expect(await translateRows()).toEqual([]);
  });

  it('publishes again when translating moves the revision past the one the live version holds', async () => {
    const { cookie, id } = await prepare();
    translating();
    await fixQuota(10, 10);
    expect((await publishedBody(await publishing(id, cookie, 2))).rev).toBe(2);
    expect(await versionCount()).toBe(1);
    await fixQuota(100);
    later();

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.rev).toBe(3);
    expect(body.languages?.fr?.state).toBe('public');
    expect(await versionCount()).toBe(2);
    const stored = await DB.prepare('select draft_rev from site_versions order by version').all<{
      draft_rev: number;
    }>();
    expect(stored.results).toEqual([{ draft_rev: 2 }, { draft_rev: 3 }]);
    expect(await languageObject(id, 'fr')).toBeDefined();
  });

  it('keeps the batches already paid when the credits run out midway', async () => {
    const { cookie, id, site } = await prepare(longer);
    translating();
    await fixQuota(10, 6);
    expect(charsOf(collectFields(site, []))).toBeGreaterThan(8000);

    const body = await publishedBody(await publishing(id, cookie, 2));

    const status = body.languages?.fr;
    expect(status).toMatchObject({ state: 'pending', reason: 'ai.quota_reached' });
    expect(status?.done).toBeGreaterThan(0);
    expect(status?.done).toBeLessThan(status?.total ?? 0);
    expect(asked).toHaveLength(1);
    expect(Object.keys((await draftOf(id)).site.translations?.fr ?? {})).toHaveLength(
      status?.done ?? -1,
    );
    expect(await creditsUsed()).toBe(10 - 1);
    expect(await translateRows()).toHaveLength(1);
  });

  it('refuses invalid model output, charges nothing and keeps the language pending', async () => {
    const { cookie, id } = await prepare();
    translating((text) => `<b>${text}</b>`);

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.languages?.fr).toMatchObject({
      state: 'pending',
      reason: 'translation.output_invalid',
      done: 0,
    });
    expect(await creditsUsed()).toBe(0);
    expect((await draftOf(id)).site.translations).toBeUndefined();
  });

  it('never overwrites a manual text, marks it stale and does not count it', async () => {
    const { cookie, id, site } = await prepare();
    const manual = {
      fr: {
        'meta.title': {
          text: 'Ma boutique',
          sourceHash: sourceHashOf('Old title'),
          status: 'manual',
        },
      },
    };
    await save(id, cookie, siteSchema.parse({ ...site, translations: manual }), 2);
    translating();

    const body = await publishedBody(await publishing(id, cookie, 3));

    const entry = (await draftOf(id)).site.translations?.fr?.['meta.title'];
    expect(entry).toMatchObject({ text: 'Ma boutique', status: 'stale' });
    expect(asked.flat()).not.toContain('meta.title');
    expect(body.languages?.fr).toMatchObject({
      state: 'pending',
      reason: 'translation.language_incomplete',
    });
    expect((await livePage(id))?.translations).toBeUndefined();
    expect(await languageKeys(id)).toEqual([]);
  });

  it('counts a reviewed text as done', async () => {
    const { cookie, id, site } = await prepare();
    const title = {
      text: 'Ma boutique',
      sourceHash: sourceHashOf(site.meta.title),
      status: 'reviewed',
    };
    await save(
      id,
      cookie,
      siteSchema.parse({ ...site, translations: { fr: { 'meta.title': title } } }),
      2,
    );
    translating();

    const body = await publishedBody(await publishing(id, cookie, 3));

    expect(body.languages?.fr?.state).toBe('public');
    expect(asked.flat()).not.toContain('meta.title');
    expect((await languageObject(id, 'fr'))?.meta.title).toBe('Ma boutique');
  });

  it('charges once when the same publish is repeated after the charge', async () => {
    const { cookie, id, site } = await prepare();
    translating();
    const fields = collectFields(site, []);
    const credits = translationCredits(charsOf(fields));
    await seedCharge(await firstBatchId(id, 2, fields), credits);

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.languages?.fr?.state).toBe('public');
    expect(await creditsUsed()).toBe(credits);
    expect(await translateRows()).toHaveLength(1);
  });

  it('discards the batch when the same request id was charged with other credits', async () => {
    const { cookie, id, site } = await prepare();
    translating();
    const fields = collectFields(site, []);
    const credits = translationCredits(charsOf(fields)) + 1;
    await seedCharge(await firstBatchId(id, 2, fields), credits);

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.languages?.fr).toMatchObject({ state: 'pending', reason: 'error.unexpected' });
    expect(await creditsUsed()).toBe(credits);
    expect(await translateRows()).toHaveLength(1);
    expect((await draftOf(id)).site.translations).toBeUndefined();
  });

  it('keeps a language offline on the next publish while it is still incomplete', async () => {
    const { cookie, id, next } = await publishThenGoOffline();
    const first = await publishedBody(await publishing(id, cookie, next));
    later();

    const second = await publishedBody(await publishing(id, cookie, next));

    expect(first.languages?.fr?.state).toBe('offline');
    expect(second.languages?.fr).toMatchObject({
      state: 'offline',
      reason: 'ai.own_key_exhausted',
    });
    expect((await livePage(id))?.translations).toBeUndefined();
    expect(await languageKeys(id)).toEqual([]);
  });

  it('refuses a publish inside the cooldown before it asks the model or spends credits', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    const spent = await creditsUsed();
    const next = await rename(id, cookie);
    const calls = asked.length;

    const response = await publishing(id, cookie, next);

    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe('publish.too_soon');
    expect(asked).toHaveLength(calls);
    expect(await creditsUsed()).toBe(spent);
  });

  it('refuses inside the cooldown before saving when only a human text became stale', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    const stored = await draftOf(id);
    const entries = stored.site.translations?.fr ?? {};
    const title = entries['meta.title'];
    if (!title) throw new Error('fixture');
    const edited = siteSchema.parse({
      ...stored.site,
      meta: { ...stored.site.meta, title: 'Outra loja' },
      translations: { fr: { ...entries, 'meta.title': { ...title, status: 'manual' } } },
    });
    expect((await save(id, cookie, edited, stored.rev)).status).toBe(200);
    const calls = asked.length;

    const response = await publishing(id, cookie, stored.rev + 1);

    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe('publish.too_soon');
    const after = await draftOf(id);
    expect(after.rev).toBe(stored.rev + 1);
    expect(after.site.translations?.fr?.['meta.title']?.status).toBe('manual');
    expect(asked).toHaveLength(calls);
  });

  it('uses the own key and charges no shared credits', async () => {
    const { cookie, id } = await prepare();
    await connectKey(cookie);
    translating();

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.languages?.fr?.state).toBe('public');
    expect(new Set(outside.geminiKeys)).toEqual(new Set([OWN_KEY]));
    expect(await creditsUsed()).toBe(0);
    expect(await translateRows()).toEqual([]);
  });

  it('keeps the translations when the draft changed while the model worked', async () => {
    const { cookie, id } = await prepare();
    translating();
    let release: () => void = () => undefined;
    outside.geminiGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const running = publishing(id, cookie, 2);
    await untilGeminiHeld();
    const stored = await draftOf(id);
    const renamed = {
      ...stored.site,
      meta: { ...stored.site.meta, description: 'Nova descricao' },
    };
    expect((await save(id, cookie, renamed, 2)).status).toBe(200);
    release();

    const response = await running;

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('draft.conflict');
    const after = await draftOf(id);
    expect(after.site.meta.description).toBe('Nova descricao');
    expect(Object.keys(after.site.translations?.fr ?? {}).length).toBeGreaterThan(0);
    expect(await versionCount()).toBe(0);
    expect(await translateRows()).toHaveLength(1);
  });

  it('answers not found for the site of another owner and asks the model nothing', async () => {
    const { id } = await prepare();
    translating();
    const { cookie: other } = await owner('bia@example.com', 'outra');

    const response = await publishing(id, other, 2);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect(asked).toEqual([]);
    expect(await livePage(id)).toBeUndefined();
  });

  it('keeps the translations but leaves them out when the app is off', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    const stored = await draftOf(id);
    const off = siteSchema.parse({
      ...stored.site,
      apps: { translation: { ...stored.site.apps.translation, enabled: false } },
    });
    await save(id, cookie, off, stored.rev);
    later();
    asked.length = 0;

    const body = await publishedBody(await publishing(id, cookie, stored.rev + 1));

    expect(body).toEqual({ published: true });
    expect(asked).toEqual([]);
    expect((await livePage(id))?.translations).toBeUndefined();
    expect(await languageKeys(id)).toEqual([]);
    expect(await liveMetadata(id)).toEqual({ statistics: '0' });
    expect((await draftOf(id)).site.translations?.fr).toBeDefined();
  });

  it('keeps the language object while published.json cannot be written', async () => {
    const { cookie, id, next } = await publishThenGoOffline();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const existing = await BUCKET.head(`sites/${id}/published.json`);
    if (!existing) throw new Error('not published');
    vi.spyOn(BUCKET, 'put').mockResolvedValueOnce(existing).mockRejectedValueOnce(new Error('r2'));

    const response = await publishing(id, cookie, next);

    expect(response.status).toBe(500);
    expect(await languageObject(id, 'fr')).toBeDefined();
    expect((await liveMetadata(id))?.public).toBe('fr');
  });

  it('writes the metadata and the language objects of a site published before they existed', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    const stored = await BUCKET.get(`sites/${id}/published.json`);
    await BUCKET.put(`sites/${id}/published.json`, (await stored?.text()) ?? null, {
      customMetadata: { public: 'fr', offline: '' },
    });
    await BUCKET.delete(`sites/${id}/published/fr.json`);
    later();
    asked.length = 0;

    const response = await publishing(id, cookie, 3);

    expect(response.status).toBe(200);
    expect(asked).toEqual([]);
    expect(await liveMetadata(id)).toMatchObject({ public: 'fr', switcher: 'top' });
    expect((await liveMetadata(id))?.main).toBeDefined();
    expect(await languageObject(id, 'fr')).toBeDefined();
    expect(await versionCount()).toBe(1);
  });

  it('leaves the stored copy alone when nothing changed', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    later();
    const put = vi.spyOn(BUCKET, 'put');

    expect((await publishing(id, cookie, 3)).status).toBe(200);

    expect(put).not.toHaveBeenCalled();
  });

  it('removes the language objects with the published copy when the site is unpublished', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    expect(await languageKeys(id)).toHaveLength(1);
    later();

    const response = await send(`/editar/${id}/despublicar`, cookie, '{}');

    expect(response.status).toBe(200);
    expect(await livePage(id)).toBeUndefined();
    expect(await languageKeys(id)).toEqual([]);
  });

  it('restores the language objects of a lost published copy and tolerates a failed cleanup', async () => {
    const { cookie, id } = await prepare();
    translating();
    await publishing(id, cookie, 2);
    await BUCKET.delete([`sites/${id}/published.json`, `sites/${id}/published/fr.json`]);
    later();
    vi.spyOn(BUCKET, 'delete').mockRejectedValueOnce(new Error('r2'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await publishing(id, cookie, 3);

    expect(response.status).toBe(200);
    expect(await languageObject(id, 'fr')).toBeDefined();
    expect((await liveMetadata(id))?.public).toBe('fr');
  });

  it('keeps the plain answer for a site without the app', async () => {
    const { cookie, id } = await owner();

    const response = await publishing(id, cookie, 1);

    expect(await response.json()).toEqual({ published: true });
    expect(await livePage(id)).toEqual(defaultSite('Loja', 'en'));
    expect(await (await BUCKET.get(`sites/${id}/published.json`))?.text()).toBe(
      JSON.stringify((await draftOf(id)).site),
    );
    expect(await liveMetadata(id)).toEqual({ statistics: '0' });
    expect(await languageKeys(id)).toEqual([]);
  });
});

describe('translation size cap', () => {
  const entries = (count: number, length: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `x.${String(index)}`,
        { text: 'a'.repeat(length), sourceHash: sourceHashOf('x'), status: 'translated' },
      ]),
    );

  const grow = (site: Site): Site => {
    const template = site.sections.find((section) => section.type === 'benefits');
    if (!template) throw new Error('no benefits section');
    const clones = Array.from({ length: 8 }, (_, index) => ({
      ...template,
      id: `bigsection${String(index)}0`,
      items: Array.from({ length: 10 }, (_item, step) => ({
        id: `bigitem${String(index)}${String(step).padStart(2, '0')}x`,
        title: `Beneficio ${String(step)}`,
        text: LONG,
      })),
    }));
    return siteSchema.parse({
      ...site,
      sections: [...site.sections, ...clones],
      apps: {
        translation: {
          enabled: true,
          config: { languages: ['fr', 'de'], switcher: 'top', doNotTranslate: [] },
        },
      },
    });
  };

  it('saves translations inside their cap and refuses more', async () => {
    const { cookie, id, site } = await prepare();
    const big = (count: number) =>
      siteSchema.parse({ ...site, translations: { fr: entries(count, 2000) } });

    expect((await save(id, cookie, big(60), 2)).status).toBe(200);

    const refused = await save(id, cookie, big(90), 3);
    expect(refused.status).toBe(413);
    expect(await errorOf(refused)).toBe('draft.too_large');
  });

  it('does not send the language that would not fit and translates the others', async () => {
    const { cookie, id, site } = await prepare(grow);
    await fixQuota(100);
    translating();
    const fields = collectFields(site, []);

    const body = await publishedBody(await publishing(id, cookie, 2));

    expect(body.languages?.fr).toMatchObject({ state: 'public', done: fields.length });
    expect(body.languages?.de).toMatchObject({
      state: 'pending',
      reason: 'draft.too_large',
      done: 0,
    });
    expect(asked).toHaveLength(splitBatches(fields).length);
    const stored = (await draftOf(id)).site.translations;
    expect(Object.keys(stored ?? {})).toEqual(['fr']);
    expect(await creditsUsed()).toBe(translationCredits(charsOf(fields)));
  });
});

describe('shared key out of quota', () => {
  it('keeps the general message and publishes the original', async () => {
    const { cookie, id } = await prepare();
    outside.gemini = 'spent';

    const response = await publishing(id, cookie, 2);

    expect(response.status).toBe(200);
    expect((await publishedBody(response)).languages?.fr).toMatchObject({
      state: 'pending',
      reason: 'ai.exhausted',
    });
    expect(await creditsUsed()).toBe(0);
  });
});

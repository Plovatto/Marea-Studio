import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendPublish } from './publish.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const answer = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const stored = {
  en: { 'meta.title': { text: 'Shop', sourceHash: '0123456789abcdef', status: 'translated' } },
};

describe('sendPublish', () => {
  it('posts the rev and keeps a plain answer plain', async () => {
    const fetcher = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(answer(200, { published: true }));

    await expect(sendPublish('/editar/x/publicar')(4)).resolves.toEqual({ type: 'published' });

    expect(fetcher.mock.calls[0]?.[1]?.body).toBe('{"rev":4}');
  });

  it('returns the rev, the language statuses and the stored translations to adopt', async () => {
    const body = {
      rev: 7,
      languages: {
        en: { state: 'offline', reason: 'ai.exhausted', done: 1, total: 3 },
        es: { state: 'public', done: 3, total: 3 },
      },
      translations: stored,
    };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(200, { published: true, ...body }));

    await expect(sendPublish('/editar/x/publicar')(6)).resolves.toEqual({
      type: 'published',
      translated: body,
    });
  });

  it('turns a reason it does not know into the unexpected error code', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      answer(200, {
        published: true,
        rev: 2,
        languages: { en: { state: 'pending', reason: 'something.new', done: 0, total: 2 } },
      }),
    );

    const result = await sendPublish('/editar/x/publicar')(1);

    expect(result).toMatchObject({
      type: 'published',
      translated: { languages: { en: { reason: 'error.unexpected' } } },
    });
  });

  it('does not adopt an answer with broken translations', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      answer(200, {
        published: true,
        rev: 2,
        languages: {},
        translations: { xx: { a: { text: 'x', sourceHash: 'bad', status: 'translated' } } },
      }),
    );

    await expect(sendPublish('/editar/x/publicar')(1)).resolves.toEqual({ type: 'published' });
  });

  it('passes a refusal through', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(409, { error: 'draft.conflict' }));

    await expect(sendPublish('/editar/x/publicar')(1)).resolves.toEqual({
      type: 'refused',
      error: 'draft.conflict',
    });
  });
});

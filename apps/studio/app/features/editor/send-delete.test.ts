import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendDelete } from './publish.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const answer = (status: number, body: object) => new Response(JSON.stringify(body), { status });

describe('sendDelete', () => {
  it('posts the confirmation and finishes when the server says it is done', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(200, { deleted: true }));

    await expect(sendDelete('/editar/x/apagar')('loja', false)).resolves.toEqual({
      type: 'deleted',
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[1]?.body).toBe(
      '{"confirm":"loja","acknowledgeSubscribers":false}',
    );
  });

  it('sends the acknowledgement of live subscribers', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(200, { deleted: true }));

    await sendDelete('/editar/x/apagar')('loja', true);

    expect(fetcher.mock.calls[0]?.[1]?.body).toBe(
      '{"confirm":"loja","acknowledgeSubscribers":true}',
    );
  });

  it('hands the live subscribers refusal back with its count', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      answer(409, { error: 'delete.live_subscribers', params: { count: 3 } }),
    );

    await expect(sendDelete('/editar/x/apagar')('loja', false)).resolves.toEqual({
      type: 'refused',
      error: 'delete.live_subscribers',
      params: { count: 3 },
    });
  });

  it('asks again while the server reports that files remain', async () => {
    const fetcher = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer(202, { deleted: false }))
      .mockResolvedValueOnce(answer(202, { deleted: false }))
      .mockResolvedValueOnce(answer(200, { deleted: true }));

    await expect(sendDelete('/editar/x/apagar')('loja', false)).resolves.toEqual({
      type: 'deleted',
    });

    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('gives up with its own error after four unfinished answers', async () => {
    const fetcher = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(answer(202, { deleted: false })));

    await expect(sendDelete('/editar/x/apagar')('loja', false)).resolves.toEqual({
      type: 'refused',
      error: 'delete.incomplete',
    });

    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it('stops at the first refusal', async () => {
    const fetcher = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(answer(429, { error: 'delete.daily_limit', params: { max: 20 } }));

    await expect(sendDelete('/editar/x/apagar')('loja', false)).resolves.toEqual({
      type: 'refused',
      error: 'delete.daily_limit',
      params: { max: 20 },
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it } from 'vitest';
import worker from '../workers/app.ts';
import { MAX_BODY_BYTES } from '../app/sites/draft.server.ts';
import { createOwnedSite as owner, DB, jsonErrorOf as errorOf, ORIGIN, withApp } from './setup.ts';

withApp();

const CHUNK = 16 * 1024;
const CHUNKS = 400;

function streamed(path: string, cookie: string, first: string) {
  let pulled = 0;
  const filler = new TextEncoder().encode(' '.repeat(CHUNK));
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        pulled += 1;
        if (pulled > CHUNKS) controller.close();
        else controller.enqueue(pulled === 1 ? new TextEncoder().encode(first) : filler);
      },
    },
    { highWaterMark: 0 },
  );
  const init: RequestInit & { duplex: 'half' } = {
    method: 'POST',
    body,
    duplex: 'half',
    headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
  };
  return { request: new Request(`${ORIGIN}${path}`, init), pulls: () => pulled };
}

describe('the body of a request behind a session', () => {
  it('stops reading a draft that has no declared length once it passes the limit', async () => {
    const { cookie, id } = await owner();
    const { request, pulls } = streamed(`/editar/${id}/rascunho`, cookie, '{"rev":1,"site":');

    const response = await worker.fetch(request);

    expect([response.status, await errorOf(response)]).toEqual([413, 'draft.too_large']);
    expect(pulls()).toBeLessThanOrEqual(Math.ceil(MAX_BODY_BYTES / CHUNK) + 2);
  });

  it('stops reading a rename that has no declared length and keeps the name', async () => {
    const { cookie, id } = await owner();
    const before = await DB.prepare('select name from sites where id = ?')
      .bind(id)
      .first<{ name: string }>();
    const { request, pulls } = streamed(`/renomear/${id}`, cookie, '{"name":"');

    const response = await worker.fetch(request);

    expect([response.status, await errorOf(response)]).toEqual([400, 'request.invalid']);
    expect(pulls()).toBeLessThanOrEqual(3);
    expect(
      await DB.prepare('select name from sites where id = ?').bind(id).first<{ name: string }>(),
    ).toEqual(before);
  });

  it('stops reading an unpublish request that has no declared length', async () => {
    const { cookie, id } = await owner();
    const { request, pulls } = streamed(`/editar/${id}/despublicar`, cookie, '{');

    const response = await worker.fetch(request);

    expect([response.status, await errorOf(response)]).toEqual([400, 'request.invalid']);
    expect(pulls()).toBeLessThanOrEqual(3);
  });
});

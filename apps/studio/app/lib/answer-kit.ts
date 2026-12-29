import { expect, it, vi } from 'vitest';

const UNEXPECTED = { type: 'refused', error: 'error.unexpected', unanswered: true };

const answered = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

export function itChecksTheAnswer<Result>(
  send: () => Promise<Result>,
  valids: readonly (readonly [unknown, Result])[],
  malformed: readonly unknown[],
) {
  it.each(valids.map((valid) => [JSON.stringify(valid[0]), valid] as const))(
    'keeps the behavior for the valid answer %s',
    async (_label, [body, result]) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(answered(body));

      expect(await send()).toEqual(result);
    },
  );

  it.each(malformed.map((body) => [JSON.stringify(body), body] as const))(
    'treats %s as an unexpected answer',
    async (_label, body) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(answered(body));

      expect(await send()).toEqual(UNEXPECTED);
    },
  );

  it('treats an answer that is not JSON as unexpected', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>', { status: 200 }));

    expect(await send()).toEqual(UNEXPECTED);
  });
}

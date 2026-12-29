import { expect, it, vi } from 'vitest';

const UNEXPECTED = { type: 'refused', error: 'error.unexpected', unanswered: true };

const answered = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

export function itChecksTheAnswer<Result>(
  send: () => Promise<Result>,
  valid: readonly [unknown, Result],
  malformed: readonly unknown[],
) {
  it('keeps the behavior for a valid answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(answered(valid[0]));

    expect(await send()).toEqual(valid[1]);
  });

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

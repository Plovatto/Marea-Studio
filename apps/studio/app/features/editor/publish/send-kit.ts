import { afterEach, vi } from 'vitest';

export const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status });

export const restoreMocksAfterEach = () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
};

import { describe, expect, it } from 'vitest';
import { health } from '../src/index.ts';

describe('health', () => {
  it('answers ok and is never cached', async () => {
    const response = health();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});

import { describe, expect, it } from 'vitest';
import { applyExtraHeaders } from '../src/extra-headers.ts';

describe('extra response headers', () => {
  it('appends cookies without dropping the ones already set', () => {
    const response = new Response(null, { headers: { 'set-cookie': 'a=1' } });
    applyExtraHeaders(response, new Headers([['set-cookie', 'b=2']]));

    expect(response.headers.getSetCookie()).toEqual(['a=1', 'b=2']);
  });

  it('adds cache-control when the response has none', () => {
    const response = new Response(null);
    applyExtraHeaders(response, new Headers({ 'cache-control': 'private, no-store' }));

    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('keeps the cache-control a handler chose', () => {
    const response = new Response(null, { headers: { 'cache-control': 'public, max-age=60' } });
    applyExtraHeaders(response, new Headers({ 'cache-control': 'private, no-store' }));

    expect(response.headers.get('cache-control')).toBe('public, max-age=60');
  });
});

import { describe, expect, it } from 'vitest';
import { get, withApp } from './setup.ts';

withApp();

describe('font stylesheet', () => {
  it('serves the hosted faces without a session', async () => {
    const response = await get('/fontes.css');
    const css = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/css');
    expect(css).toContain("font-family:'Caveat'");
  });
});

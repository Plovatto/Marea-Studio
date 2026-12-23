import { describe, expect, it } from 'vitest';
import { createHttpClient, passesTurnstile, TURNSTILE_HOST } from '../src/index.ts';

const verdict = (body: unknown, status = 200) =>
  createHttpClient([TURNSTILE_HOST], () =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );

const check = { secret: 's', token: 't', ip: '203.0.113.1' };

describe('Turnstile check', () => {
  it('passes only on success', async () => {
    expect(await passesTurnstile(verdict({ success: true }), check)).toBe(true);
    expect(await passesTurnstile(verdict({ success: false }), check)).toBe(false);
    expect(await passesTurnstile(verdict({ success: true }, 500), check)).toBe(false);
    expect(await passesTurnstile(verdict('odd'), check)).toBe(false);
  });

  it('requires the expected hostname when one is given', async () => {
    const served = verdict({ success: true, hostname: 'loja.plovatto.dev' });
    expect(await passesTurnstile(served, { ...check, hostname: 'loja.plovatto.dev' })).toBe(true);
    expect(await passesTurnstile(served, { ...check, hostname: 'outra.plovatto.dev' })).toBe(false);
    expect(
      await passesTurnstile(verdict({ success: true }), {
        ...check,
        hostname: 'loja.plovatto.dev',
      }),
    ).toBe(false);
  });

  it('requires the expected action and customer data when they are given', async () => {
    const served = verdict({ success: true, action: 'visitor-check', cdata: 'site-1' });
    const expected = { ...check, action: 'visitor-check', cdata: 'site-1' };
    expect(await passesTurnstile(served, expected)).toBe(true);
    expect(await passesTurnstile(served, { ...expected, action: 'sign-in' })).toBe(false);
    expect(await passesTurnstile(served, { ...expected, cdata: 'site-2' })).toBe(false);
    expect(await passesTurnstile(verdict({ success: true }), expected)).toBe(false);
    expect(await passesTurnstile(served, check)).toBe(true);
  });
});

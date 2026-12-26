import { describe, expect, it, vi } from 'vitest';
import {
  askCode,
  cookiesOf,
  count,
  DB,
  errorOf,
  get,
  lastCode,
  outbox,
  outside,
  post,
  SESSION_COOKIE,
  signInByCode,
  withApp,
  withCode,
} from './setup.ts';

withApp();

const wrong = () => (lastCode() === '000000' ? '111111' : '000000');

const later = (ms: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + ms);
};

describe('sign in with an e-mail code', () => {
  it('sends a code and opens a session with it', async () => {
    const sent = await askCode(' Ana@Example.com ');

    expect(sent.status).toBe(200);
    expect(outbox).toEqual([expect.objectContaining({ to: 'ana@example.com' })]);

    const done = await withCode(lastCode());

    expect(done.status).toBe(302);
    expect(done.headers.get('location')).toBe('/');
    expect((await get('/', cookiesOf(done))).status).toBe(200);
  });

  it('sets a __Host- session cookie for 30 days', async () => {
    await askCode();
    const cookie =
      (await withCode(lastCode())).headers
        .getSetCookie()
        .find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? '';

    expect(cookie).toMatch(/; Secure/i);
    expect(cookie).toMatch(/; HttpOnly/i);
    expect(cookie).toMatch(/; SameSite=Lax/i);
    expect(cookie).toMatch(/; Path=\/(;|$)/i);
    expect(cookie).toMatch(/; Max-Age=2592000/i);
    expect(cookie).not.toMatch(/Domain=/i);
  });

  it('never stores the code in clear text', async () => {
    await askCode();

    const rows = await DB.prepare('select value from verification').all<{ value: string }>();

    expect(rows.results).toHaveLength(1);
    expect(rows.results[0]?.value).not.toContain(lastCode());
  });

  it('answers the same for a new and an existing account', async () => {
    await signInByCode();
    await DB.prepare('delete from auth_limits').run();
    const page = async (email: string) =>
      (await (await askCode(email)).text()).replaceAll(email, '').replaceAll(/nonce="\w+"/g, '');

    expect(await page('ana@example.com')).toBe(await page('bia@example.com'));
  });

  it('rejects a wrong code', async () => {
    await askCode();

    expect(await errorOf(await withCode(wrong()))).toBe('code.invalid');
    expect(await count('session')).toBe(0);
  });

  it('rejects an expired code', async () => {
    await askCode();
    later(5 * 60_000 + 1000);

    expect(await errorOf(await withCode(lastCode()))).toBe('code.expired');
  });

  it('rejects a used code', async () => {
    await askCode();
    await withCode(lastCode());

    expect(await errorOf(await withCode(lastCode()))).toBe('code.invalid');
    expect(await count('session')).toBe(1);
  });

  it('drops the code after three wrong attempts', async () => {
    await askCode();
    for (let attempt = 0; attempt < 3; attempt += 1) await withCode(wrong());

    expect(await errorOf(await withCode(lastCode()))).toBe('code.too_many_attempts');
    expect(await count('session')).toBe(0);
  });

  it('invalidates the previous code when a new one is sent', async () => {
    await askCode();
    const first = lastCode();
    later(61_000);
    await askCode();

    if (first !== lastCode()) expect(await errorOf(await withCode(first))).toBe('code.invalid');
    expect((await withCode(lastCode())).status).toBe(302);
  });
});

describe('sending limits', () => {
  it('requires the Turnstile check', async () => {
    outside.human = false;

    expect(await errorOf(await askCode())).toBe('captcha.failed');
    expect(outbox).toEqual([]);
  });

  it.each([
    ['another action', { action: 'visitor-check' }],
    ['another hostname', { hostname: 'loja.plovatto.dev' }],
  ])('refuses a pass issued for %s', async (_label, served) => {
    outside.captcha = { ...outside.captcha, ...served };

    expect(await errorOf(await askCode())).toBe('captcha.failed');
    expect(outbox).toEqual([]);
  });

  it('waits 60 seconds between two codes for one address', async () => {
    await askCode();

    expect(await errorOf(await askCode())).toBe('request.rate_limited');
    later(60_000);
    expect((await askCode()).status).toBe(200);
    expect(outbox).toHaveLength(2);
  });

  it('allows five codes per hour for one address', async () => {
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let index = 0; index < 5; index += 1) {
      vi.setSystemTime(start + index * 61_000);
      await askCode();
    }
    vi.setSystemTime(start + 6 * 61_000);

    expect(await errorOf(await askCode())).toBe('request.rate_limited');
    expect(outbox).toHaveLength(5);
  });

  it('allows twenty codes per hour for one IP', async () => {
    for (let index = 0; index < 20; index += 1) await askCode(`p${String(index)}@example.com`);

    expect(await errorOf(await askCode('last@example.com'))).toBe('request.rate_limited');
    expect((await askCode('last@example.com', '203.0.113.2')).status).toBe(200);
  });

  it('counts the addresses of one IPv6 network as one IP for the codes', async () => {
    for (let index = 0; index < 20; index += 1) {
      await askCode(`p${String(index)}@example.com`, `2001:db8:0:7::${String(index + 1)}`);
    }

    const sameNetwork = await askCode('last@example.com', '2001:db8:0:7:ffff::1');
    const otherNetwork = await askCode('last@example.com', '2001:db8:0:8::1');

    expect(await errorOf(sameNetwork)).toBe('request.rate_limited');
    expect(otherNetwork.status).toBe(200);
  });

  it('keeps no IP address in the keys of the limits', async () => {
    await askCode('ana@example.com', '203.0.113.1');
    await askCode('bia@example.com', '2001:db8:0:7::1');

    const keys = (await DB.prepare('select key from auth_limits').all<{ key: string }>()).results;

    expect(keys.length).toBeGreaterThan(0);
    expect(keys.map((row) => row.key).join('|')).not.toMatch(/203\.0\.113|2001|db8/u);
  });

  it('suggests Google after ninety codes in a day', async () => {
    for (let index = 0; index < 90; index += 1) {
      await askCode(`p${String(index)}@example.com`, `198.51.100.${String(index)}`);
    }

    expect(await errorOf(await askCode('last@example.com', '203.0.113.9'))).toBe(
      'code.daily_limit',
    );
    expect(outbox).toHaveLength(90);
  });

  it.each(['', 'ana', `${'a'.repeat(250)}@x.com`])('rejects the address %s', async (email) => {
    expect(await errorOf(await askCode(email))).toBe('email.invalid');
    expect(outbox).toEqual([]);
  });

  it('rejects an unknown field', async () => {
    const response = await post('/entrar', { intent: 'google', extra: 'x' });

    expect(response.status).toBe(400);
  });

  it('reports a provider failure', async () => {
    outside.mailStatus = 500;

    expect(await errorOf(await askCode())).toBe('code.send_failed');
  });

  it('keeps e-mails and codes out of the logs', async () => {
    const lines: unknown[] = [];
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(...args);
      });
    }
    await askCode();
    await withCode(wrong());
    await withCode(lastCode());
    const code = lastCode();
    outside.mailStatus = 500;
    await askCode('bia@example.com');

    const logged = lines.map(String).join(' ');
    expect(logged).not.toContain('@example.com');
    expect(logged).not.toContain(code);
  });
});

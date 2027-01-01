import { consumeDailyLimit } from '@marea/db';
import { describe, expect, it, vi } from 'vitest';
import {
  askCode,
  CODE_COOKIE,
  cookiesOf,
  count,
  DB,
  errorOf,
  fillEmailLog,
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
import { later } from './shared-kit.ts';

withApp();

const wrong = () => (lastCode() === '00000000' ? '11111111' : '00000000');

const unbound = { binding: '' };

const MORNING = Date.parse('2026-03-10T08:00:00Z');

async function expectOnlyThisNetworkLimited() {
  expect(await errorOf(await askCode('ana@example.com', '198.51.100.7'))).toBe(
    'request.rate_limited',
  );
  expect((await askCode('ana@example.com', '203.0.113.1')).status).toBe(200);
}

async function askThreeCodes() {
  for (let index = 0; index < 3; index += 1) {
    at(index * 61_000);
    await askCode('ana@example.com', '198.51.100.7');
  }
}

const at = (ms: number) => {
  if (!vi.isFakeTimers()) vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MORNING + ms);
};

const MINUTES = 60_000;
const HOURS = 60 * MINUTES;

const bindingKeys = async () =>
  (
    await DB.prepare("select identifier from verification where identifier like 'signin:%'").all<{
      identifier: string;
    }>()
  ).results.map((row) => row.identifier);

function expectHostCookie(response: Response, name: string, seconds: number) {
  const cookie =
    response.headers.getSetCookie().find((value) => value.startsWith(`${name}=`)) ?? '';

  expect(cookie).toMatch(/; Secure/i);
  expect(cookie).toMatch(/; HttpOnly/i);
  expect(cookie).toMatch(/; SameSite=Lax/i);
  expect(cookie).toMatch(/; Path=\/(;|$)/i);
  expect(cookie).toContain(`; Max-Age=${String(seconds)}`);
  expect(cookie).not.toMatch(/Domain=/i);
}

const emailLogTotal = async () =>
  (await DB.prepare('select count(*) as total from email_log').first<{ total: number }>())?.total;

const spendDailyCodes = async (count: number) => {
  for (let index = 0; index < count; index += 1) {
    await consumeDailyLimit(DB, { key: 'code:day', max: 90, now: Date.now() });
  }
};

const expectOnlyAccountsPass = async () => {
  const stranger = await askCode('new@example.com', '198.51.100.1');
  const customer = await askCode('ana@example.com', '198.51.100.2');

  expect(stranger.status).toBe(429);
  expect(await errorOf(stranger)).toBe('code.daily_limit');
  expect(customer.status).toBe(200);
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

    expectHostCookie(await withCode(lastCode()), SESSION_COOKIE, 2592000);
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

  it('keeps the code of one browser when the same address asks again from another one', async () => {
    const mine = cookiesOf(await askCode('ana@example.com', '203.0.113.1'));
    const code = lastCode();
    const strangers = cookiesOf(await askCode('ana@example.com', '203.0.113.2'));

    expect(await errorOf(await withCode(code, 'ana@example.com', { binding: strangers }))).toBe(
      'code.invalid',
    );
    expect((await withCode(code, 'ana@example.com', { binding: mine })).status).toBe(302);
  });
});

describe('code of eight digits', () => {
  it('sends eight digits', async () => {
    await askCode();

    expect(outbox.at(-1)?.text).toMatch(/(?<!\d)\d{8}(?!\d)/u);
    expect(outbox.at(-1)?.text).not.toMatch(/(?<!\d)\d{6}(?!\d)/u);
  });

  it.each(['', '1', '123456', '1234567a', '123456789', ' 1234 5678'])(
    'answers %j with code.invalid and does not count an attempt',
    async (typed) => {
      await askCode();
      for (let attempt = 0; attempt < 3; attempt += 1) {
        expect(await errorOf(await withCode(typed))).toBe('code.invalid');
      }

      expect((await withCode(lastCode())).status).toBe(302);
    },
  );
});

describe('code bound to the browser', () => {
  it('sets a __Host- cookie for five minutes when the code is sent', async () => {
    expectHostCookie(await askCode(), CODE_COOKIE, 300);
  });

  it('gives a different cookie to every request', async () => {
    const first = cookiesOf(await askCode('ana@example.com', '203.0.113.1'));
    const second = cookiesOf(await askCode('bia@example.com', '203.0.113.2'));

    expect(first).not.toBe(second);
  });

  it('keeps the cookie value out of the database', async () => {
    const value = cookiesOf(await askCode()).split('=')[1] ?? '';
    const keys = (await DB.prepare('select key from auth_limits').all<{ key: string }>()).results;

    expect(value.length).toBeGreaterThanOrEqual(32);
    expect(keys.map((row) => row.key).join('|')).not.toContain(value);
  });

  it('answers code.invalid without the cookie, even for the right code', async () => {
    await askCode();

    expect(await errorOf(await withCode(lastCode(), 'ana@example.com', unbound))).toBe(
      'code.invalid',
    );
    expect(await count('session')).toBe(0);
  });

  it('does not let a request without the cookie wear out the code', async () => {
    await askCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await withCode(wrong(), 'ana@example.com', unbound);
    }

    expect((await withCode(lastCode())).status).toBe(302);
  });

  it('does not let a cookie issued for another address wear out the code', async () => {
    const mine = cookiesOf(await askCode('ana@example.com', '203.0.113.1'));
    const code = lastCode();
    const strangers = cookiesOf(await askCode('bia@example.com', '203.0.113.2'));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await withCode(wrong(), 'ana@example.com', { binding: strangers });
    }

    expect((await withCode(code, 'ana@example.com', { binding: mine })).status).toBe(302);
  });

  it('replaces the code of a browser that asks again and leaves other browsers alone', async () => {
    const other = cookiesOf(await askCode('ana@example.com', '203.0.113.2'));
    const otherCode = lastCode();
    const first = cookiesOf(await askCode('ana@example.com', '203.0.113.1'));
    const firstCode = lastCode();
    later(61_000);
    const second = cookiesOf(await askCode('ana@example.com', '203.0.113.1', { cookie: first }));
    const secondCode = lastCode();

    expect(await bindingKeys()).toHaveLength(2);
    expect(await errorOf(await withCode(firstCode, 'ana@example.com', { binding: first }))).toBe(
      'code.invalid',
    );
    expect((await withCode(otherCode, 'ana@example.com', { binding: other })).status).toBe(302);
    expect((await withCode(secondCode, 'ana@example.com', { binding: second })).status).toBe(302);
  });

  it('does not let a stranger who asked for a code wear out the code of the owner', async () => {
    const mine = cookiesOf(await askCode('ana@example.com', '203.0.113.1'));
    const code = lastCode();
    const strangers = cookiesOf(await askCode('ana@example.com', '203.0.113.2'));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await withCode(code, 'ana@example.com', { binding: strangers });
    }

    expect((await withCode(code, 'ana@example.com', { binding: mine })).status).toBe(302);
  });

  it('keeps the attempts of each browser on their own', async () => {
    const mine = cookiesOf(await askCode('ana@example.com', '203.0.113.1'));
    const code = lastCode();
    const strangers = cookiesOf(await askCode('ana@example.com', '203.0.113.2'));
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await withCode(wrong(), 'ana@example.com', { binding: strangers });
    }

    expect(await errorOf(await withCode(code, 'ana@example.com', { binding: strangers }))).toBe(
      'code.too_many_attempts',
    );
    expect((await withCode(code, 'ana@example.com', { binding: mine })).status).toBe(302);
  });

  it('refuses the cookie after the code expires', async () => {
    await askCode();
    later(5 * 60_000 + 1000);

    expect(await errorOf(await withCode(lastCode()))).toBe('code.expired');
    expect(await errorOf(await withCode(lastCode()))).toBe('code.invalid');
  });

  it('spends the cookie with the code', async () => {
    const binding = cookiesOf(await askCode());
    expect(await bindingKeys()).toHaveLength(1);
    const done = await withCode(lastCode());

    expect(await bindingKeys()).toEqual([]);
    expect(done.headers.getSetCookie().join('|')).toMatch(
      new RegExp(`${CODE_COOKIE}=;.*Max-Age=0`, 'iu'),
    );
    expect(await errorOf(await withCode(lastCode(), 'ana@example.com', { binding }))).toBe(
      'code.invalid',
    );
    expect(await count('session')).toBe(1);
  });
});

describe('verify limits', () => {
  const guess = (email: string, ip = '203.0.113.1') => withCode('1', email, { ...unbound, ip });

  it('allows thirty tries per hour for one network, whatever the address', async () => {
    for (let index = 0; index < 15; index += 1) {
      await guess('ana@example.com');
      await guess('bia@example.com');
    }

    const refused = await guess('cris@example.com');

    expect(refused.status).toBe(429);
    expect(await errorOf(refused)).toBe('request.rate_limited');
    expect(await errorOf(await guess('cris@example.com', '203.0.113.2'))).toBe('code.invalid');
  });

  it('lets a request that holds the cookie through when the network is over the limit', async () => {
    await askCode();
    for (let index = 0; index < 30; index += 1) await guess('ana@example.com');

    expect(await errorOf(await guess('ana@example.com'))).toBe('request.rate_limited');
    expect((await withCode(lastCode())).status).toBe(302);
  });

  it('does not charge the network for requests that hold the cookie', async () => {
    await askCode();
    await withCode(wrong());
    await withCode(lastCode());

    const rows = await DB.prepare("select key from auth_limits where key like 'verify:ip:%'").all();

    expect(rows.results).toEqual([]);
  });

  it('opens a new window after an hour', async () => {
    for (let index = 0; index < 30; index += 1) await guess('ana@example.com');
    later(60 * 60_000);

    expect(await errorOf(await guess('ana@example.com'))).toBe('code.invalid');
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

  it('allows three codes per hour and four per day for one address and network', async () => {
    for (let index = 0; index < 3; index += 1) {
      at(index * 61_000);
      await askCode();
    }
    at(3 * 61_000);
    expect(await errorOf(await askCode())).toBe('request.rate_limited');

    at(61 * MINUTES);
    expect((await askCode()).status).toBe(200);
    at(3 * HOURS);
    expect(await errorOf(await askCode())).toBe('request.rate_limited');
    expect(outbox).toHaveLength(4);

    at(25 * HOURS);
    expect((await askCode()).status).toBe(200);
  });

  it('allows thirty codes per day for one network', async () => {
    at(0);
    for (let index = 0; index < 20; index += 1) await askCode(`p${String(index)}@example.com`);
    at(61 * MINUTES);
    for (let index = 20; index < 30; index += 1) await askCode(`p${String(index)}@example.com`);
    at(3 * HOURS);

    expect(await errorOf(await askCode('last@example.com'))).toBe('request.rate_limited');
    expect((await askCode('last@example.com', '203.0.113.2')).status).toBe(200);
    expect(outbox).toHaveLength(31);

    at(25 * HOURS);
    expect((await askCode('last@example.com')).status).toBe(200);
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
    const ipv4 = '203.0.113.1';
    const ipv6 = '2001:db8:0:7::1';
    const addresses = [
      ipv4,
      ipv6,
      '2001:db8:0:7:0:0:0:1',
      ['2001', '0db8', '0000', '0007', '0000', '0000', '0000', '0001'].join(':'),
      '2001:db8:0:7::',
      '2001:db8:0:7::/64',
      '2001:db8::/48',
    ];
    await askCode('ana@example.com', ipv4);
    await askCode('bia@example.com', ipv6);

    const keys = (await DB.prepare('select key from auth_limits').all<{ key: string }>()).results;
    const kindShape = /^(?:ip|ip-day|cooldown|hour|address-network|address-wide|address|day)$/u;
    const digestShape = /^(?:[0-9a-f]{64}|[A-Za-z0-9+/]{43}=)$/u;
    const dayShape = /^\d{4}-\d{2}-\d{2}$/u;

    expect(keys.length).toBeGreaterThan(0);
    for (const { key } of keys) {
      const [prefix, kind = '', ...segments] = key.split(':');
      if (dayShape.test(segments.at(-1) ?? '')) segments.pop();
      expect(prefix).toBe('code');
      expect(kind).toMatch(kindShape);
      for (const segment of segments) expect(segment).toMatch(digestShape);
      for (const address of addresses) expect(key).not.toContain(address);
    }
  });

  it('suggests Google after sixty codes for new addresses in a day', async () => {
    for (let index = 0; index < 60; index += 1) {
      await askCode(`p${String(index)}@example.com`, `198.51.100.${String(index)}`);
    }

    expect(await errorOf(await askCode('last@example.com', '203.0.113.9'))).toBe(
      'code.daily_limit',
    );
    expect(outbox).toHaveLength(60);
  });

  it('keeps the last thirty codes of the day for addresses that have an account', async () => {
    await signInByCode('ana@example.com');
    await spendDailyCodes(59);

    await expectOnlyAccountsPass();
  });

  it('refuses every address after ninety codes, with the same answer', async () => {
    await signInByCode('ana@example.com');
    await spendDailyCodes(89);

    const stranger = await askCode('new@example.com', '198.51.100.1');
    const customer = await askCode('ana@example.com', '198.51.100.2');

    expect([stranger.status, customer.status]).toEqual([429, 429]);
    expect([await errorOf(stranger), await errorOf(customer)]).toEqual([
      'code.daily_limit',
      'code.daily_limit',
    ]);
  });

  it('keeps sending codes while invitations are already refused, until the provider limit', async () => {
    await fillEmailLog(70);

    const sent = await askCode('ana@example.com', '198.51.100.1');

    expect(sent.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(await emailLogTotal()).toBe(71);
  });

  it('keeps the last fifteen e-mails of the day for addresses that have an account', async () => {
    await signInByCode('ana@example.com');
    await fillEmailLog(84);

    await expectOnlyAccountsPass();

    expect(await emailLogTotal()).toBe(86);
  });

  it('counts every code in the shared e-mail budget and refuses past the provider limit', async () => {
    await signInByCode('ana@example.com');
    await fillEmailLog(98);

    const last = await askCode('ana@example.com', '198.51.100.1');
    const over = await askCode('ana@example.com', '198.51.100.2');

    expect(last.status).toBe(200);
    expect(over.status).toBe(429);
    expect(await errorOf(over)).toBe('code.daily_limit');
    expect(await emailLogTotal()).toBe(100);
  });

  it('frees the shared budget slot when the code e-mail fails', async () => {
    outside.mailStatus = 500;

    const failed = await askCode();

    expect(failed.status).toBe(502);
    expect(await emailLogTotal()).toBe(0);
  });

  it('allows twelve codes per day for one address, from any network', async () => {
    for (let index = 0; index < 12; index += 1) {
      await askCode('ana@example.com', `198.51.100.${String(index)}`);
    }

    expect(await errorOf(await askCode('ana@example.com', '198.51.100.200'))).toBe(
      'request.rate_limited',
    );
    expect((await askCode('bia@example.com', '198.51.100.200')).status).toBe(200);
    expect(outbox).toHaveLength(13);

    later(25 * 60 * 60_000);

    expect((await askCode('ana@example.com', '198.51.100.201')).status).toBe(200);
  });

  it('stops ten networks with four codes each at the ceiling of twelve, not at forty', async () => {
    for (let index = 0; index < 10; index += 1) {
      for (let round = 0; round < 4; round += 1) {
        at(round * 61 * MINUTES);
        await askCode('ana@example.com', `198.51.100.${String(index)}`);
      }
    }

    expect(outbox).toHaveLength(12);
  });

  it('caps one IPv6 network of 48 bits at eight codes a day for one address', async () => {
    for (let index = 1; index <= 8; index += 1) {
      expect((await askCode('ana@example.com', `2001:db8:0:${String(index)}::1`)).status).toBe(200);
    }

    expect(await errorOf(await askCode('ana@example.com', '2001:db8:0:9::1'))).toBe(
      'request.rate_limited',
    );
    expect((await askCode('ana@example.com', '203.0.113.99')).status).toBe(200);
    expect((await askCode('bia@example.com', '2001:db8:0:9::1')).status).toBe(200);
  });

  it('refuses the owner for the rest of the day once three networks spent the twelve codes', async () => {
    for (let index = 0; index < 3; index += 1) {
      for (let round = 0; round < 4; round += 1) {
        at(round * 61 * MINUTES);
        await askCode('ana@example.com', `198.51.100.${String(index)}`);
      }
    }
    at(5 * HOURS);

    expect(outbox).toHaveLength(12);
    expect(await errorOf(await askCode('ana@example.com', '203.0.113.99'))).toBe(
      'request.rate_limited',
    );
  });

  it('never lets one address use more of the account reserve than its ceiling', async () => {
    for (let index = 0; index < 20; index += 1) {
      await askCode('ana@example.com', `198.51.100.${String(index)}`);
    }

    expect(outbox.length).toBeLessThan(15);
  });

  it('lets the owner ask again while the address is below twelve codes a day', async () => {
    for (let index = 0; index < 10; index += 1) {
      await askCode('ana@example.com', `198.51.100.${String(index)}`);
    }

    expect((await askCode('ana@example.com', '203.0.113.99')).status).toBe(200);
  });

  it('does not let a stranger use up the one minute wait of an address', async () => {
    await askCode('ana@example.com', '198.51.100.7');

    expect((await askCode('ana@example.com', '203.0.113.1')).status).toBe(200);
    expect(outbox).toHaveLength(2);
  });

  it('does not let a stranger use up the three codes per hour of an address', async () => {
    await askThreeCodes();
    at(3 * 61_000);

    await expectOnlyThisNetworkLimited();
  });

  it('does not let one network reach the four codes per day of an address', async () => {
    await askThreeCodes();
    at(61 * MINUTES);
    await askCode('ana@example.com', '198.51.100.7');
    at(3 * HOURS);

    await expectOnlyThisNetworkLimited();
  });

  it('keeps the earlier code and stores none when the e-mail fails', async () => {
    const first = cookiesOf(await askCode());
    const code = lastCode();
    const before = await bindingKeys();
    later(61_000);
    outside.mailStatus = 500;

    const failed = await askCode('ana@example.com', '203.0.113.1', { cookie: first });

    expect(failed.status).toBe(502);
    expect(failed.headers.getSetCookie()).toEqual([]);
    expect(await bindingKeys()).toEqual(before);
    outside.mailStatus = 200;
    expect((await withCode(code, 'ana@example.com', { binding: first })).status).toBe(302);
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

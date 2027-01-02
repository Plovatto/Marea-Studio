import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spendProductForm } from '../app/apps/visitor-limits.server.ts';
import {
  createOwnedSite,
  DB,
  fillEmailLog,
  get,
  signInByCode,
  userId,
  withApp,
  withSetting,
} from './setup.ts';

withApp();

const PATH = '/painel-marea';
const OPERATOR = 'ana@example.com';
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const NOW = Date.UTC(2026, 5, 10, 15);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

const asOperator = (run: () => Promise<void>) => withSetting('OPERATOR_EMAIL', OPERATOR, run);

const open = (cookie: string) => get(PATH, cookie, 'en');

const setEmails = async (total: number) => {
  await DB.prepare('delete from email_log').run();
  if (total > 0) await fillEmailLog(total);
};

const plain = (html: string) =>
  html
    .split('<')
    .map((chunk) => chunk.slice(chunk.indexOf('>') + 1))
    .join(' ')
    .trim()
    .split(/\s+/u)
    .join(' ');

const rowText = (html: string, label: string) => {
  const start = html.indexOf(label);
  return plain(html.slice(start, html.indexOf('</li>', start)));
};

describe('F5-10 owner guard', () => {
  it('F5-10 shows the page to the operator with a private no-store answer', async () => {
    const cookie = await signInByCode(OPERATOR);
    await asOperator(async () => {
      const response = await open(cookie);

      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(await response.text()).toContain('Marea panel');
    });
  });

  it('F5-10 answers 404 to another signed-in person', async () => {
    const cookie = await signInByCode('bia@example.com');
    await asOperator(async () => {
      const response = await open(cookie);

      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.headers.get('location')).toBeNull();
    });
  });

  it('F5-10 answers 404 to a signed-out visitor, not a sign-in redirect', async () => {
    await asOperator(async () => {
      const response = await open('');

      expect(response.status).toBe(404);
      expect(response.headers.get('location')).toBeNull();
    });
  });

  it('F5-10 answers 404 to everyone when OPERATOR_EMAIL is not set', async () => {
    const cookie = await signInByCode(OPERATOR);

    expect((await open(cookie)).status).toBe(404);
    expect((await open('')).status).toBe(404);
  });

  it('F5-10 treats an empty OPERATOR_EMAIL as not set', async () => {
    const cookie = await signInByCode(OPERATOR);
    await withSetting('OPERATOR_EMAIL', '   ', async () => {
      expect((await open(cookie)).status).toBe(404);
    });
  });

  it('F5-10 matches the operator ignoring case and surrounding spaces', async () => {
    const cookie = await signInByCode(OPERATOR);
    await withSetting('OPERATOR_EMAIL', '  ANA@Example.COM ', async () => {
      expect((await open(cookie)).status).toBe(200);
    });
  });

  it('F5-10 sends an old session of the operator back to sign in', async () => {
    const cookie = await signInByCode(OPERATOR);
    vi.setSystemTime(NOW + 16 * MINUTE);
    await asOperator(async () => {
      const response = await open(cookie);

      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe('/entrar?reauth=1');
    });
  });

  it('F5-10 answers exactly 404 to an old session of someone else', async () => {
    const cookie = await signInByCode('bia@example.com');
    vi.setSystemTime(NOW + 16 * MINUTE);
    await asOperator(async () => {
      const response = await open(cookie);

      expect(response.status).toBe(404);
      expect(response.headers.get('location')).toBeNull();
    });
  });
});

describe('F5-10 usage numbers', () => {
  it('F5-10 shows zeros and 0% on a quiet day', async () => {
    const cookie = await signInByCode(OPERATOR);
    await setEmails(0);
    await asOperator(async () => {
      const html = await (await open(cookie)).text();

      expect(rowText(html, 'E-mails sent')).toContain('0 of 100 0% Within the limit');
      expect(rowText(html, 'Visitor form submissions')).toContain('0 of 1,000 0%');
      expect(rowText(html, 'AI credits used')).toContain('0');
      expect(rowText(html, 'Proven custom domains')).toContain('0 of 100 0%');
    });
  });

  it.each([
    [79, '79 of 100 79% Within the limit'],
    [80, '80 of 100 80% Close to the limit'],
    [99, '99 of 100 99% Close to the limit'],
    [100, '100 of 100 100% Limit reached'],
    [150, '150 of 100 150% Limit reached'],
  ])('F5-10 shows %i e-mails as "%s"', async (total, expected) => {
    const cookie = await signInByCode(OPERATOR);
    await setEmails(total);
    await asOperator(async () => {
      const text = rowText(await (await open(cookie)).text(), 'E-mails sent');

      expect(text).toContain(expected);
    });
  });

  it('F5-10 counts visitor forms spent through the real product counter', async () => {
    const cookie = await signInByCode(OPERATOR);
    await spendProductForm(DB, NOW);
    await spendProductForm(DB, NOW);
    await asOperator(async () => {
      const text = rowText(await (await open(cookie)).text(), 'Visitor form submissions');

      expect(text).toContain('2 of 1,000 0% Within the limit');
    });
  });

  it('F5-10 does not count yesterday counters today', async () => {
    const cookie = await signInByCode(OPERATOR);
    await spendProductForm(DB, NOW - DAY);
    await DB.prepare('insert into kv_writes (day, count) values (?, ?)')
      .bind('2026-06-09', 700)
      .run();
    await asOperator(async () => {
      const html = await (await open(cookie)).text();

      expect(rowText(html, 'Visitor form submissions')).toContain('0 of 1,000');
      expect(rowText(html, 'System writes to KV')).toContain('0 of 800');
    });
  });

  it('F5-10 reads the AI day of the quota clock, not the UTC day, before 08:00 UTC', async () => {
    vi.setSystemTime(Date.UTC(2026, 5, 11, 2));
    const cookie = await signInByCode(OPERATOR);
    const owner = await userId(OPERATOR);
    await DB.prepare('insert into ai_usage (user_id, day, credits_used) values (?, ?, ?)')
      .bind(owner, '2026-06-10', 12)
      .run();
    await asOperator(async () => {
      const html = await (await open(cookie)).text();

      expect(rowText(html, 'AI credits used')).toContain('12');
    });
  });

  it('F5-10 answers signed-out visitors with a 404 that does not name the page', async () => {
    const response = await open('');

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('Marea panel');
  });

  it('F5-10 counts KV writes, AI use and proved domains of the day', async () => {
    const { cookie, id } = await createOwnedSite(OPERATOR, 'loja');
    const owner = await userId(OPERATOR);
    await DB.prepare('insert into ai_usage (user_id, day, credits_used) values (?, ?, ?)')
      .bind(owner, '2026-06-10', 12)
      .run();
    await DB.prepare(
      `insert into domains (id, site_id, hostname, state, challenge, verified_at, created_at, updated_at)
       values ('d1', ?, 'www.exemplo.com.br', 'active', ?, ?, ?, ?)`,
    )
      .bind(id, `marea-${'0'.repeat(32)}`, NOW, NOW, NOW)
      .run();
    await asOperator(async () => {
      const html = await (await open(cookie)).text();

      expect(rowText(html, 'System writes to KV')).toContain('1 of 800');
      expect(rowText(html, 'People who used AI credits')).toContain('1');
      expect(rowText(html, 'AI credits used')).toContain('12');
      expect(rowText(html, 'Proven custom domains')).toContain('1 of 100 1%');
    });
  });

  it('F5-10 lists the Cloudflare free limits as fixed text', async () => {
    const cookie = await signInByCode(OPERATOR);
    await asOperator(async () => {
      const html = await (await open(cookie)).text();

      expect(html).toContain('Workers: 100,000 requests per day and 10 ms of CPU per request.');
      expect(html).toContain('D1: 5,000,000 reads and 100,000 writes per day, 5 GB of storage.');
      expect(html).toContain('KV: 100,000 reads and 1,000 writes per day.');
    });
  });
});

describe('F5-10 no tenant data', () => {
  it('F5-10 shows only counts, never e-mails, site names or addresses of others', async () => {
    await createOwnedSite('bia@example.com', 'padaria-secreta');
    const { cookie } = await createOwnedSite(OPERATOR, 'loja');
    await asOperator(async () => {
      const html = await (await open(cookie)).text();

      expect(html).not.toContain('bia@example.com');
      expect(html).not.toContain('padaria-secreta');
      expect(html).not.toContain('loja.');
      expect(plain(html)).toContain('Sites 2 People with an account 2');
    });
  });
});

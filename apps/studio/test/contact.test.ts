import {
  contactSignature,
  LIMITS,
  siteSchema,
  withoutDeadContact,
  type ContactField,
} from '@marea/schema';
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendContact, type ContactDeps } from '../app/apps/contact.server.ts';
import { PURGE_BATCH, PURGE_BATCHES_PER_RUN } from '../app/apps/contact-retention.server.ts';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import worker from '../workers/app.ts';
import { resetTables } from './setup.ts';
import {
  addressOf,
  countingDb,
  failingDb,
  seedHostedSites,
  STUDIO,
  turnstileOnly,
  visitorTest as test,
  type TurnstileVerdict,
} from './visitor-kit.ts';

const SITE = '01890000-0000-7000-8000-000000000001';
const OTHER = '01890000-0000-7000-8000-000000000002';
const NOW = Date.UTC(2026, 1, 1, 12);
const DAY = 24 * 60 * 60 * 1000;
const ORIGIN = `https://${addressOf(0)}`;
const SECTION = 'contactsec1';
const EMAIL = 'ana.private@example.test';
const SECRET_TEXT = 'a private sentence nobody else should read';

const FIELDS: (ContactField & { label: string })[] = [
  { id: 'field000001', label: 'Name', type: 'name', required: true },
  { id: 'field000002', label: 'E-mail', type: 'email', required: true },
  { id: 'field000003', label: 'Phone', type: 'phone', required: false },
  { id: 'field000004', label: 'Subject', type: 'text', required: false },
  { id: 'field000005', label: 'Message', type: 'long_text', required: true },
];

interface PageOptions {
  items?: readonly object[];
  enabled?: boolean;
  hosted?: string;
  section?: object;
}

const pageJson = ({
  items = FIELDS,
  enabled = true,
  hosted = SECTION,
  section,
}: PageOptions = {}) =>
  JSON.stringify({
    apps: { contact_form: { enabled, config: { sectionId: hosted, notify: true } } },
    sections: [
      { id: 'faq0000001', type: 'faq', hidden: false, hide: {}, items: [] },
      { id: SECTION, type: 'contact', hidden: false, hide: {}, items, ...section },
    ],
  });

const ANSWERS = {
  field000001: '  Ana Souza ',
  field000002: EMAIL,
  field000003: '',
  field000004: 'Question 😀',
  field000005: SECRET_TEXT,
};

let serial = 0;

const nextRequestId = () => `request-${String(++serial).padStart(10, '0')}`;

const body = (patch: object = {}, fields: readonly ContactField[] = FIELDS) => ({
  requestId: nextRequestId(),
  form: contactSignature(fields),
  answers: ANSWERS,
  turnstile: 'token',
  ...patch,
});

const request = (
  payload: unknown = body(),
  headers: Record<string, string> = {},
  method = 'POST',
) =>
  new Request(`${STUDIO}/api/contato/enviar`, {
    method,
    headers: {
      origin: ORIGIN,
      'content-type': 'text/plain;charset=UTF-8',
      'cf-connecting-ip': '203.0.113.9',
      ...headers,
    },
    body: method === 'POST' ? JSON.stringify(payload) : null,
  });

const deps = (verdict: TurnstileVerdict = {}, patch: Partial<ContactDeps['env']> = {}) => ({
  env: {
    DB: test.DB,
    BUCKET: test.BUCKET,
    SITE_HOSTS: test.SITE_HOSTS,
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    BETTER_AUTH_URL: STUDIO,
    ...patch,
  },
  now: () => NOW,
  allowLocalhost: false,
  fetcher: turnstileOnly(SITE, verdict),
});

const send = (payload: unknown = body(), headers: Record<string, string> = {}) =>
  sendContact(request(payload, headers), deps());

const messages = async () =>
  (
    await test.DB.prepare(
      'select site_id, request_id, status, answers, size, created_at from form_messages order by id',
    ).all<{
      site_id: string;
      request_id: string;
      status: string;
      answers: string;
      size: number;
      created_at: number;
    }>()
  ).results;

const total = async (table = 'form_messages') =>
  (await test.DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())
    ?.total;

const errorOf = async (response: Response) => (await response.json<{ error: string }>()).error;

const answersOf = (row: { answers: string } | undefined) =>
  JSON.parse(row?.answers ?? '{}') as Record<string, string>;

const publish = (siteId: string, json: string) =>
  test.BUCKET.put(`sites/${siteId}/published.json`, json);

const fill = (siteId: string, count: number, at = NOW) => {
  const time = at.toString(16).padStart(12, '0');
  return test.DB.prepare(
    `with recursive n(i) as (select 0 union all select i + 1 from n where i < ?)
     insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at)
     select ? || printf('%012d', i), ?, 'old-request-' || printf('%08d', i), 'new', '{}', 2, ?, ?
     from n`,
  )
    .bind(count - 1, `${time.slice(0, 8)}-${time.slice(8)}-7000-8000-`, siteId, at, at)
    .run();
};

beforeEach(async () => {
  await resetTables();
  await seedHostedSites([SITE, OTHER]);
  await publish(SITE, pageJson());
  await publish(OTHER, pageJson());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('receiving a contact message', () => {
  it('stores the trimmed answers of every field as a new message of the site', async () => {
    const response = await send();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    const [row, ...rest] = await messages();
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ site_id: SITE, status: 'new', created_at: NOW });
    expect(JSON.parse(row?.answers ?? '')).toEqual({ ...ANSWERS, field000001: 'Ana Souza' });
    expect(row?.size).toBe(new TextEncoder().encode(row?.answers).length);
  });

  it('keeps emoji, accents and line breaks in a long answer', async () => {
    const text = `Olá 😀\nPreço: R$ 10,00 — ação\n${'ü'.repeat(500)}`;

    const response = await send(body({ answers: { ...ANSWERS, field000005: text } }));

    expect(response.status).toBe(201);
    expect(answersOf((await messages())[0]).field000005).toBe(text);
  });

  it.each([
    ['name too long', 'field000001', 'a'.repeat(LIMITS.contactName + 1)],
    ['name blank', 'field000001', '   '],
    ['e-mail without a domain', 'field000002', 'ana@'],
    ['e-mail blank', 'field000002', ''],
    ['phone with letters', 'field000003', 'call me'],
    ['phone with too few digits', 'field000003', '123'],
    ['text with a line break', 'field000004', 'one\ntwo'],
    ['text too long', 'field000004', 'a'.repeat(LIMITS.contactText + 1)],
    ['message blank', 'field000005', ' '],
    ['message too long', 'field000005', 'a'.repeat(LIMITS.contactLongText + 1)],
  ])('refuses %s', async (_label, field, value) => {
    const response = await send(body({ answers: { ...ANSWERS, [field]: value } }));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });

  it('accepts an empty answer to an optional field and each field at its largest size', async () => {
    const largest = {
      field000001: 'a'.repeat(LIMITS.contactName),
      field000002: 'ana@example.test',
      field000003: `12345${'-'.repeat(LIMITS.contactPhoneMax - 5)}`,
      field000004: 'a'.repeat(LIMITS.contactText),
      field000005: 'a'.repeat(LIMITS.contactLongText),
    };

    expect((await send(body({ answers: largest }))).status).toBe(201);
    expect((await send(body({ answers: { ...largest, field000003: '' } }))).status).toBe(201);
    expect(await total()).toBe(2);
  });

  it.each([
    [
      'a missing field',
      (answers: Record<string, string>) =>
        Object.fromEntries(Object.entries(answers).filter(([key]) => key !== 'field000003')),
    ],
    ['an unknown field', (answers: Record<string, string>) => ({ ...answers, field000009: 'x' })],
    [
      'a field with another id',
      (answers: Record<string, string>) => ({
        ...Object.fromEntries(Object.entries(answers).filter(([key]) => key !== 'field000003')),
        field000008: '',
      }),
    ],
    ['no answers at all', () => ({})],
  ])('refuses %s while the form is the one that was published', async (_label, change) => {
    const response = await send(body({ answers: change(ANSWERS) }));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });

  it.each([
    ['an unknown key', { extra: 1 }],
    ['an answer that is not text', { answers: { ...ANSWERS, field000001: 5 } }],
    ['a short request id', { requestId: 'short' }],
    ['a token that is empty', { turnstile: '' }],
  ])('refuses a request with %s', async (_label, patch) => {
    const response = await send(body(patch));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses a body above the size cap before reading it as a form', async () => {
    const response = await send(body({ answers: { ...ANSWERS, field000005: 'x'.repeat(12_000) } }));

    expect(response.status).toBe(413);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });
});

describe('a page published by the real publish step', () => {
  const published = (hosting = true) => {
    const section = createSection('contact', SECTION, 'en');
    if (section.type !== 'contact') throw new Error('fixture');
    const draft = defaultSite('Loja', 'en');
    const site = siteSchema.parse({
      ...draft,
      sections: [...draft.sections, section],
      apps: { contact_form: { enabled: hosting, config: { sectionId: SECTION, notify: true } } },
    });
    return { json: JSON.stringify(withoutDeadContact(site)), fields: section.items };
  };

  it('takes a message from a default contact section next to sections that have no items part', async () => {
    const { json, fields } = published();
    await publish(SITE, json);
    const answers = Object.fromEntries(
      fields.map((field) => [field.id, field.type === 'email' ? 'ana@example.test' : 'Ana']),
    );

    const response = await send(body({ answers }, fields));

    expect(response.status).toBe(201);
    expect(await total()).toBe(1);
  });

  it('answers unavailable once the publish step stripped the section', async () => {
    await publish(SITE, published(false).json);

    const response = await send();

    expect(await errorOf(response)).toBe('contact.unavailable');
  });
});

describe('the 8 KB cap of a message', () => {
  const single = [{ id: 'field000001', label: 'Message', type: 'long_text', required: true }];
  const exact = `${'😀'.repeat(2043)}ab`;

  const tryWith = async (value: string) => {
    await publish(SITE, pageJson({ items: single }));
    return send(body({ answers: { field000001: value } }, single as ContactField[]));
  };

  it('accepts a message of exactly 8192 bytes', async () => {
    expect(new TextEncoder().encode(JSON.stringify({ field000001: exact }))).toHaveLength(
      LIMITS.contactMessageBytes,
    );

    const response = await tryWith(exact);

    expect(response.status).toBe(201);
    expect((await messages())[0]?.size).toBe(LIMITS.contactMessageBytes);
  });

  it('refuses a message of one byte more, counted in bytes and not in characters', async () => {
    const response = await tryWith(`${exact}c`);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses three long answers that are each fine but together pass 8 KB', async () => {
    const three = ['field000001', 'field000002', 'field000003'].map((id) => ({
      id,
      label: id,
      type: 'long_text',
      required: true,
    }));
    await publish(SITE, pageJson({ items: three }));
    const answers = Object.fromEntries(three.map((item) => [item.id, 'a'.repeat(2900)]));

    const response = await send(body({ answers }, three as ContactField[]));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await total()).toBe(0);
  });
});

describe('a form changed after the page was opened', () => {
  it.each([
    [
      'a field was added',
      [...FIELDS, { id: 'field000006', label: 'More', type: 'text', required: false }],
    ],
    ['a field was removed', FIELDS.slice(0, 3)],
    [
      'a field changed type',
      FIELDS.map((item) => (item.id === 'field000004' ? { ...item, type: 'name' } : item)),
    ],
    [
      'a field became required',
      FIELDS.map((item) => (item.id === 'field000003' ? { ...item, required: true } : item)),
    ],
    ['the fields were reordered', [...FIELDS].reverse()],
  ])('asks the visitor to reload when %s', async (_label, changed) => {
    await publish(SITE, pageJson({ items: changed }));

    const response = await send();

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('contact.stale');
    expect(await total()).toBe(0);
  });

  it('does not call a changed label a changed form', async () => {
    await publish(
      SITE,
      pageJson({ items: FIELDS.map((item) => ({ ...item, label: `${item.label} (new)` })) }),
    );

    expect((await send()).status).toBe(201);
  });
});

describe('a repeated send', () => {
  it('is applied once and answers the same success the second time', async () => {
    const payload = body();

    const first = await send(payload);
    const second = await send({ ...payload, answers: { ...ANSWERS, field000004: 'changed' } });

    expect([first.status, second.status]).toEqual([201, 201]);
    expect(await second.json()).toEqual({ ok: true });
    const rows = await messages();
    expect(rows).toHaveLength(1);
    expect(answersOf(rows[0]).field000004).toBe('Question 😀');
  });

  it('stores two messages with two request ids', async () => {
    await send();
    await send();

    expect(await total()).toBe(2);
  });

  it('counts the same request id of another site apart', async () => {
    const payload = body();
    await send(payload);
    const response = await sendContact(request(payload, { origin: `https://${addressOf(1)}` }), {
      ...deps(),
      fetcher: turnstileOnly(OTHER),
    });

    expect(response.status).toBe(201);
    expect(new Set((await messages()).map((row) => row.site_id))).toEqual(new Set([SITE, OTHER]));
  });
});

describe('the inbox of a site', () => {
  it('takes 500 messages and answers its own error code for the next', async () => {
    await fill(SITE, LIMITS.contactInbox - 1);

    const last = await send();
    const over = await send();

    expect(last.status).toBe(201);
    expect(over.status).toBe(409);
    expect(await errorOf(over)).toBe('contact.inbox_full');
    expect(await total()).toBe(500);
    expect(LIMITS.contactInbox).toBe(500);
  });

  it('answers a repeated request with success even when it is full', async () => {
    const payload = body();
    await send(payload);
    await fill(SITE, LIMITS.contactInbox - 1);

    const again = await send(payload);

    expect(again.status).toBe(201);
    expect(await total()).toBe(500);
  });

  it('does not count the messages of another site', async () => {
    await fill(OTHER, LIMITS.contactInbox);

    expect((await send()).status).toBe(201);
  });
});

describe('limits', () => {
  it('allows 10 messages an hour per IP and then answers 429, another IP still passes', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) expect((await send()).status).toBe(201);

    const over = await send();
    const elsewhere = await send(body(), { 'cf-connecting-ip': '198.51.100.7' });

    expect(over.status).toBe(429);
    expect(await errorOf(over)).toBe('request.rate_limited');
    expect(elsewhere.status).toBe(201);
    expect(await total()).toBe(11);
  });

  it('allows 100 messages a day per site and then answers 429 to any IP', async () => {
    const day = new Date(NOW).toISOString().slice(0, 10);
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`contact:site:${SITE}:${day}`, 99, NOW + DAY)
      .run();

    const last = await send(body(), { 'cf-connecting-ip': '198.51.100.1' });
    const over = await send(body(), { 'cf-connecting-ip': '198.51.100.2' });

    expect(last.status).toBe(201);
    expect(over.status).toBe(429);
    expect(await errorOf(over)).toBe('request.rate_limited');
    expect(await total()).toBe(1);
  });

  it('keeps the limits of the contact form apart from the subscribe form', async () => {
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind('subscribe:ip:203.0.113.9', 10, NOW + DAY)
      .run();

    expect((await send()).status).toBe(201);
  });

  it('writes a message with six statements at most: three batches, about ten D1 rows', async () => {
    const queries: string[] = [];
    const counted = countingDb(queries);

    const response = await sendContact(request(), deps({}, { DB: counted }));

    expect(response.status).toBe(201);
    expect(queries).toHaveLength(6);
    expect(queries.filter((query) => query.includes('form_messages'))).toHaveLength(2);
  });
});

describe('the app and the page', () => {
  it.each([
    ['the app is off', pageJson({ enabled: false })],
    ['the app hosts another section', pageJson({ hosted: 'faq0000001' })],
    ['the section is hidden', pageJson({ section: { hidden: true } })],
    ['the items part of the section is hidden', pageJson({ section: { hide: { itens: true } } })],
    ['the contact section is gone from the page', JSON.stringify({ apps: {}, sections: [] })],
    ['the published copy is not a site', '{"broken":'],
    ['the section lists no fields', pageJson({ items: [] })],
    ['the site is not published', undefined],
  ])('answers unavailable when %s', async (_label, json) => {
    if (json === undefined) await test.BUCKET.delete(`sites/${SITE}/published.json`);
    else await publish(SITE, json);

    const response = await send();

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('contact.unavailable');
    expect(await total()).toBe(0);
  });

  it('answers unavailable while a site that is not published again has no copy, then works', async () => {
    await test.BUCKET.delete(`sites/${SITE}/published.json`);
    await send();
    await publish(SITE, pageJson());

    expect((await send()).status).toBe(201);
    expect(await total()).toBe(1);
  });
});

describe('the visitor check', () => {
  it.each([
    ['a failed check', { human: false }],
    ['a pass for another action', { action: 'sign-in' }],
    ['a pass for another site', { cdata: OTHER }],
    ['a pass served on the site hostname', { servedOn: addressOf(0) }],
  ])('refuses %s without spending the limits or storing anything', async (_label, verdict) => {
    const response = await sendContact(request(), deps(verdict));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('captcha.failed');
    expect(await total()).toBe(0);
    expect(await total('auth_limits')).toBe(0);
  });

  it('fails closed when the check cannot be reached', async () => {
    const response = await sendContact(request(), {
      ...deps(),
      fetcher: vi.fn<typeof fetch>(() => Promise.reject(new Error('offline'))),
    });

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('captcha.failed');
    expect(await total()).toBe(0);
  });
});

describe('who is asking', () => {
  it.each([
    ['an unknown site', 'https://nobody.plovatto.dev'],
    ['a page without TLS', ORIGIN.replace('https:', 'http:')],
    ['the studio itself', STUDIO],
    ['an address with a port', `${ORIGIN}:8443`],
  ])('refuses %s and sends no CORS grant', async (_label, origin) => {
    const response = await send(body(), { origin });

    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe('request.forbidden');
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(await total()).toBe(0);
  });

  it('refuses a request with no origin', async () => {
    const withoutOrigin = new Request(`${STUDIO}/api/contato/enviar`, {
      method: 'POST',
      body: JSON.stringify(body()),
    });

    expect((await sendContact(withoutOrigin, deps())).status).toBe(403);
  });

  it('takes the site from the origin and never from the body', async () => {
    const response = await sendContact(
      request(body({ siteId: SITE }), { origin: `https://${addressOf(1)}` }),
      { ...deps(), fetcher: turnstileOnly(OTHER) },
    );

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
  });

  it('files the message under the site that asked, never under another one', async () => {
    const response = await sendContact(request(body(), { origin: `https://${addressOf(1)}` }), {
      ...deps(),
      fetcher: turnstileOnly(OTHER),
    });

    expect(response.status).toBe(201);
    expect((await messages()).map((row) => row.site_id)).toEqual([OTHER]);
  });

  it('judges the form of the site that asked: the other site form is stale or unavailable', async () => {
    const small = FIELDS.slice(0, 2);
    await publish(OTHER, pageJson({ items: small }));

    const stale = await sendContact(request(body(), { origin: `https://${addressOf(1)}` }), {
      ...deps(),
      fetcher: turnstileOnly(OTHER),
    });
    await test.BUCKET.delete(`sites/${OTHER}/published.json`);
    const gone = await sendContact(
      request(body({}, small), { origin: `https://${addressOf(1)}` }),
      { ...deps(), fetcher: turnstileOnly(OTHER) },
    );

    expect(await errorOf(stale)).toBe('contact.stale');
    expect(await errorOf(gone)).toBe('contact.unavailable');
    expect(await total()).toBe(0);
  });

  it('answers a preflight only for a published site and sends no body', async () => {
    const granted = await sendContact(request(null, {}, 'OPTIONS'), deps());
    const refused = await sendContact(
      request(null, { origin: 'https://evil.test' }, 'OPTIONS'),
      deps(),
    );

    expect(granted.status).toBe(204);
    expect(granted.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(granted.headers.get('access-control-allow-headers')).toBe('content-type');
    expect(refused.status).toBe(403);
    expect(await total()).toBe(0);
  });
});

describe('what the service keeps private', () => {
  const spies = () =>
    (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );

  const printed = (logs: ReturnType<typeof spies>) =>
    JSON.stringify(logs.flatMap((spy) => spy.mock.calls));

  it('logs nothing about a message that was stored or refused', async () => {
    const logs = spies();

    await send();
    await send(body({ answers: { ...ANSWERS, field000002: 'broken' } }));
    await send(body({ form: 'old' }));
    await publish(SITE, pageJson({ enabled: false }));
    await send();

    const text = printed(logs);
    expect(text).not.toContain(EMAIL);
    expect(text).not.toContain(SECRET_TEXT);
    expect(text).not.toContain('Ana Souza');
  });

  it('logs only the error name and the site id when the handler fails', async () => {
    const logs = spies();
    const broken = failingDb(`boom ${EMAIL} ${SECRET_TEXT}`);

    const response = await sendContact(request(), deps({}, { DB: broken }));

    expect(response.status).toBe(500);
    expect(await errorOf(response)).toBe('error.unexpected');
    const text = printed(logs);
    expect(text).not.toContain(EMAIL);
    expect(text).not.toContain(SECRET_TEXT);
    expect(text).toContain(SITE);
  });

  it('never echoes what was sent, in a success or in any refusal', async () => {
    const answers = [
      await send(),
      await send(body({ answers: { ...ANSWERS, field000002: `${EMAIL} broken` } })),
      await send(body({ form: 'old' })),
      await send(body({ turnstile: '' })),
    ];

    for (const response of answers) {
      const text = await response.text();
      expect(text).not.toContain(EMAIL);
      expect(text).not.toContain(SECRET_TEXT);
      expect(Object.keys(JSON.parse(text) as object)).toHaveLength(1);
    }
  });

  it('puts no part of the message in a URL or a header of the answer', async () => {
    const response = await send();

    const headers = JSON.stringify([...response.headers.entries()]);
    expect(headers).not.toContain(EMAIL);
    expect(headers).not.toContain('Ana');
    expect(response.url).not.toContain(EMAIL);
  });
});

describe('retention of 180 days', () => {
  const runCron = async () => {
    const context = createExecutionContext();
    worker.scheduled(createScheduledController(), env, context);
    await waitOnExecutionContext(context);
  };

  const at = (time: number) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(time);
  };

  const OLD = NOW - (LIMITS.contactRetentionDays + 1) * DAY;

  it('removes messages older than 180 days and keeps the others, in the hourly run', async () => {
    await fill(SITE, 3, OLD);
    await fill(OTHER, 2, NOW - (LIMITS.contactRetentionDays - 1) * DAY);
    at(NOW);

    await runCron();

    expect((await messages()).map((row) => row.site_id)).toEqual([OTHER, OTHER]);
  });

  it('takes a small batch each run and finishes over several runs, repeating changes nothing', async () => {
    const batch = PURGE_BATCH * PURGE_BATCHES_PER_RUN;
    await fill(SITE, batch + 50, OLD);
    at(NOW);

    await runCron();
    expect(await total()).toBe(50);
    await runCron();
    expect(await total()).toBe(0);
    await runCron();
    expect(await total()).toBe(0);
  });

  it('leaves a message that is exactly 180 days old', async () => {
    await fill(SITE, 1, NOW - LIMITS.contactRetentionDays * DAY);
    at(NOW);

    await runCron();

    expect(await total()).toBe(1);
  });
});

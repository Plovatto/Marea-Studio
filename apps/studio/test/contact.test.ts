import {
  contactSignature,
  LIMITS,
  siteSchema,
  withoutDeadAppSections,
  type ContactField,
} from '@marea/schema';
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { sendContact } from '../app/apps/contact.server.ts';
import { PURGE_BATCH, PURGE_BATCHES_PER_RUN } from '../app/apps/purge-batches.server.ts';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import worker from '../workers/app.ts';
import { visitorSuite } from './visitor-suite.ts';
import {
  addressOf,
  countRows,
  errorOf,
  expectAnswer,
  publishPage,
  turnstileOnly,
  visitorTest as test,
} from './visitor-kit.ts';
import { SITE_ID } from './shared-kit.ts';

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

const total = (table = 'form_messages') => countRows(table);

const answersOf = (row: { answers: string } | undefined) =>
  JSON.parse(row?.answers ?? '{}') as Record<string, string>;

const publish = publishPage;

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

const { request, deps, send } = visitorSuite({
  scope: 'contact',
  table: 'form_messages',
  secret: EMAIL,
  site: SITE_ID,
  other: OTHER,
  origin: ORIGIN,
  now: NOW,
  body: (patch) => body(patch),
  invalid: () => body({ answers: { ...ANSWERS, field000002: 'broken' } }),
  path: '/api/contato/enviar',
  page: pageJson,
  call: sendContact,
  turnOff: () => publish(SITE_ID, pageJson({ enabled: false })),
  badPatches: [['an answer that is not text', { answers: { ...ANSWERS, field000001: 5 } }]],
  pages: [
    ['the app being off', pageJson({ enabled: false })],
    ['the app hosting another section', pageJson({ hosted: 'faq0000001' })],
    ['the section being hidden', pageJson({ section: { hidden: true } })],
    ['the items part hidden', pageJson({ section: { hide: { itens: true } } })],
    ['no contact section on the page', JSON.stringify({ apps: {}, sections: [] })],
    ['a section with no fields', pageJson({ items: [] })],
  ],
  unavailable: 'contact.unavailable',
});

describe('receiving a contact message', () => {
  it('stores the trimmed answers of every field as a new message of the site', async () => {
    const response = await send();

    expect(response.status).toBe(201);
    const [row, ...rest] = await messages();
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ site_id: SITE_ID, status: 'new', created_at: NOW });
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

    await expectAnswer(response, 400, 'request.invalid');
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

    await expectAnswer(response, 400, 'request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses a body above the size cap before reading it as a form', async () => {
    const response = await send(body({ answers: { ...ANSWERS, field000005: 'x'.repeat(12_000) } }));

    await expectAnswer(response, 413, 'request.invalid');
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
    return { json: JSON.stringify(withoutDeadAppSections(site)), fields: section.items };
  };

  it('takes a message from a default contact section next to sections that have no items part', async () => {
    const { json, fields } = published();
    await publish(SITE_ID, json);
    const answers = Object.fromEntries(
      fields.map((field) => [field.id, field.type === 'email' ? 'ana@example.test' : 'Ana']),
    );

    const response = await send(body({ answers }, fields));

    expect(response.status).toBe(201);
    expect(await total()).toBe(1);
  });

  it('answers unavailable once the publish step stripped the section', async () => {
    await publish(SITE_ID, published(false).json);

    const response = await send();

    expect(await errorOf(response)).toBe('contact.unavailable');
  });
});

describe('the 8 KB cap of a message', () => {
  const single = [{ id: 'field000001', label: 'Message', type: 'long_text', required: true }];
  const exact = `${'😀'.repeat(2043)}ab`;

  const tryWith = async (value: string) => {
    await publish(SITE_ID, pageJson({ items: single }));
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

    await expectAnswer(response, 400, 'request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses three long answers that are each fine but together pass 8 KB', async () => {
    const three = ['field000001', 'field000002', 'field000003'].map((id) => ({
      id,
      label: id,
      type: 'long_text',
      required: true,
    }));
    await publish(SITE_ID, pageJson({ items: three }));
    const answers = Object.fromEntries(three.map((item) => [item.id, 'a'.repeat(2900)]));

    const response = await send(body({ answers }, three as ContactField[]));

    await expectAnswer(response, 400, 'request.invalid');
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
    await publish(SITE_ID, pageJson({ items: changed }));

    const response = await send();

    await expectAnswer(response, 409, 'contact.stale');
    expect(await total()).toBe(0);
  });

  it('does not call a changed label a changed form', async () => {
    await publish(
      SITE_ID,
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
    expect(new Set((await messages()).map((row) => row.site_id))).toEqual(
      new Set([SITE_ID, OTHER]),
    );
  });
});

describe('the inbox of a site', () => {
  it('takes 500 messages and answers its own error code for the next', async () => {
    await fill(SITE_ID, LIMITS.contactInbox - 1);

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
    await fill(SITE_ID, LIMITS.contactInbox - 1);

    const again = await send(payload);

    expect(again.status).toBe(201);
    expect(await total()).toBe(500);
  });

  it('does not count the messages of another site', async () => {
    await fill(OTHER, LIMITS.contactInbox);

    expect((await send()).status).toBe(201);
  });
});

describe('the app and the page', () => {
  it('works again after the page is published again', async () => {
    await test.BUCKET.delete(`sites/${SITE_ID}/published.json`);
    await send();
    await publish(SITE_ID, pageJson());

    expect((await send()).status).toBe(201);
    expect(await total()).toBe(1);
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
    await fill(SITE_ID, 3, OLD);
    await fill(OTHER, 2, NOW - (LIMITS.contactRetentionDays - 1) * DAY);
    at(NOW);

    await runCron();

    expect((await messages()).map((row) => row.site_id)).toEqual([OTHER, OTHER]);
  });

  it('takes a small batch each run and finishes over several runs, repeating changes nothing', async () => {
    const batch = PURGE_BATCH * PURGE_BATCHES_PER_RUN;
    await fill(SITE_ID, batch + 50, OLD);
    at(NOW);

    await runCron();
    expect(await total()).toBe(50);
    await runCron();
    expect(await total()).toBe(0);
    await runCron();
    expect(await total()).toBe(0);
  });

  it('leaves a message that is exactly 180 days old', async () => {
    await fill(SITE_ID, 1, NOW - LIMITS.contactRetentionDays * DAY);
    at(NOW);

    await runCron();

    expect(await total()).toBe(1);
  });
});

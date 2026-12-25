import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { openClientPanel, setLanguage } from './studio.ts';

const STUDIO_DIR = fileURLToPath(new URL('../../apps/studio/', import.meta.url));
const STATE = '../../.wrangler/state';

const LONG_PLAN = 'Plano trimestral premium com acompanhamento';
const LONG_LABEL = 'A'.repeat(80);
const LONG_EMAIL = `${'long.address.'.repeat(5)}x@example.com`;
const BIG_AMOUNT_MINOR = 12_345_678;
const BIG_VISITS = 1_234_567;

const PLAN_ID = 'basic00001';
const STATUSES = ['active', 'past_due', 'trial'] as const;

const published = () =>
  JSON.stringify({
    apps: {
      plans: {
        enabled: true,
        config: {
          sectionId: 'pricing0001',
          billing: { cycle: 'mensal', annualDiscount: 0 },
          trial: { on: false },
          rules: { reminder: true, selfCancel: true, planChange: true },
        },
      },
      contact_form: { enabled: true, config: { sectionId: 'contactsec1', notify: true } },
      mailing_list: { enabled: true },
      statistics: { enabled: true, config: {} },
    },
    nav: { showButton: true, button: { text: LONG_LABEL } },
    sections: [
      {
        id: 'pricing0001',
        type: 'pricing',
        hidden: false,
        hide: {},
        content: {},
        items: [
          {
            id: PLAN_ID,
            name: LONG_PLAN,
            price: { type: 'amount', amount_minor: BIG_AMOUNT_MINOR, currency: 'BRL' },
            period: 'month',
          },
        ],
      },
      {
        id: 'contactsec1',
        type: 'contact',
        hidden: false,
        hide: {},
        items: [
          { id: 'field000001', label: LONG_LABEL, type: 'name', required: true },
          { id: 'field000002', label: 'Note', type: 'long_text', required: false },
        ],
      },
    ],
  });

const rowsSql = (siteId: string) => {
  const tag = siteId.slice(-8);
  const people = STATUSES.map((status, index) => ({ id: randomUUID(), status, index }));
  const [first] = people;
  return [
    ...people.map(({ id, status, index }) => {
      const email = index === 0 ? LONG_EMAIL : `p${String(index)}@example.com`;
      return `insert into subscribers (id, site_id, plan_id, cycle, amount_minor, currency, name, email, status, status_at, asaas_customer_id, asaas_subscription_id, created_at, updated_at) values ('${id}', '${siteId}', '${PLAN_ID}', 'month', ${String(BIG_AMOUNT_MINOR)}, 'BRL', '${LONG_LABEL}', '${email}', '${status}', 0, 'cus_${tag}_${String(index)}', 'sub_${tag}_${String(index)}', 1, 1);`;
    }),
    ...(['overdue', 'paid', 'pending'] as const).map(
      (status, index) =>
        `insert into charges (site_id, asaas_payment_id, subscriber_id, status, amount_minor, due_date, event_at, created_at, updated_at) values ('${siteId}', 'pay_${tag}_${String(index)}', '${first?.id ?? ''}', '${status}', ${String(BIG_AMOUNT_MINOR)}, '2030-01-0${String(index + 1)}', 0, 1, 1);`,
    ),
    `insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at) values ('${randomUUID()}', '${siteId}', 'request-00000001', 'new', '{"field000001":"${LONG_LABEL}","field000002":"${LONG_EMAIL}"}', 10, 1000000, 1000000);`,
    ...Array.from(
      { length: 12 },
      (_, ago) =>
        `insert into site_stats_daily (site_id, day, kind, target, count) values ('${siteId}', date('now', '-${String(ago)} day'), 'visit', '', ${String(BIG_VISITS - ago)});`,
    ),
    `insert into site_stats_daily (site_id, day, kind, target, count) values ('${siteId}', date('now'), 'click', 'nav', ${String(BIG_VISITS)});`,
    `insert into site_stats_daily (site_id, day, kind, target, count) values ('${siteId}', date('now'), 'click', 'gone000001.cta', 3);`,
    `insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at) values ('${randomUUID()}', '${siteId}', 'request-00000002', '${LONG_EMAIL}', 'I agree to receive e-mails.', '0123456789abcdef', 1000000);`,
  ].join('\n');
};

const WRANGLER = join(STUDIO_DIR, 'node_modules/wrangler/bin/wrangler.js');

const wrangler = (args: readonly string[]) =>
  execFileSync(process.execPath, [WRANGLER, ...args, '--local', '--persist-to', STATE], {
    cwd: STUDIO_DIR,
    stdio: 'pipe',
  });

function seedPanel(siteId: string) {
  const dir = mkdtempSync(join(tmpdir(), 'marea-panel-'));
  const sql = join(dir, 'rows.sql');
  const json = join(dir, 'published.json');
  writeFileSync(sql, rowsSql(siteId));
  writeFileSync(json, published());
  wrangler(['d1', 'execute', 'marea-studio', '--file', sql]);
  wrangler([
    'r2',
    'object',
    'put',
    `marea-studio/sites/${siteId}/published.json`,
    '--file',
    json,
    '--content-type',
    'application/json',
  ]);
}

export async function openSeededPanel(page: Page, lang: string) {
  const siteId = await openClientPanel(page, `${lang}${Date.now().toString(36)}`);
  seedPanel(siteId);
  await setLanguage(page, lang);
  return siteId;
}

const pacificDay = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

export function exhaustAiCredits(emailPrefix: string) {
  const dir = mkdtempSync(join(tmpdir(), 'marea-ai-'));
  const sql = join(dir, 'rows.sql');
  writeFileSync(
    sql,
    `insert or replace into ai_usage (user_id, day, credits_used) select id, '${pacificDay()}', 100000 from "user" where email like '${emailPrefix}%';`,
  );
  wrangler(['d1', 'execute', 'marea-studio', '--file', sql]);
}

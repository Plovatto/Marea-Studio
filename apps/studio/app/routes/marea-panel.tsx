import { quotaDay } from '@marea/ai';
import { createTranslator, mareaPanel, type Locale } from '@marea/i18n';
import { EMAIL_DAILY_LIMIT, readProductUsage } from '@marea/db';
import { CLOUDFLARE_FREE_LIMITS, DOMAIN_LIMITS, LIMITS } from '@marea/schema';
import { MareaLogo } from '@marea/ui';
import { Card, Item, ItemList, NOTE_CLASS, Pill, Stat, StatGrid } from '../admin/panel-kit.tsx';
import { AdminErrorBoundary, t as adminT } from '../admin/panel-ui.tsx';
import { operatorGuarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { useLocale } from '../components/use-locale.ts';
import { numberFormat } from '../lib/number-format.ts';
import { pageTitle } from '../lib/page-title.ts';
import type { Route } from './+types/marea-panel.ts';

const tPanel = createTranslator(mareaPanel);

const NEAR_PERCENT = 80;

const ROW_LABELS = {
  emails: 'rowEmails',
  forms: 'rowForms',
  aiUsers: 'rowAiUsers',
  aiCredits: 'rowAiCredits',
  domains: 'rowDomains',
  kvWrites: 'rowKv',
} as const;

const STATE_LABELS = { ok: 'stateOk', near: 'stateNear', full: 'stateFull' } as const;

const STATE_TONES = { ok: 'ok', near: 'neutral', full: 'alert' } as const;

type RowKey = keyof typeof ROW_LABELS;

type State = keyof typeof STATE_LABELS;

function stateOf(used: number, limit: number): State {
  if (used >= limit) return 'full';
  return used * 100 >= limit * NEAR_PERCENT ? 'near' : 'ok';
}

function meter(key: RowKey, used: number, limit: number | null) {
  if (limit === null) return { key, used, limit, percent: null, state: 'ok' as State };
  return {
    key,
    used,
    limit,
    percent: Math.floor((used * 100) / limit),
    state: stateOf(used, limit),
  };
}

export const loader = operatorGuarded(async () => {
  const { DB, KV_DAILY_WRITE_LIMIT: kvLimit } = appEnv();
  const usage = await readProductUsage(DB, Date.now(), quotaDay(Date.now()));
  return {
    day: usage.day,
    rows: [
      meter('emails', usage.emails, EMAIL_DAILY_LIMIT),
      meter('forms', usage.forms, LIMITS.formsPerProductPerDay),
      meter('aiUsers', usage.aiUsers, null),
      meter('aiCredits', usage.aiCredits, null),
      meter('domains', usage.domains, DOMAIN_LIMITS.total),
      meter('kvWrites', usage.kvWrites, kvLimit),
    ],
    sites: usage.sites,
    users: usage.users,
  };
});

export const meta = ({ matches, loaderData }: Route.MetaArgs) =>
  pageTitle(matches, (locale) =>
    loaderData ? tPanel(locale, 'title') : adminT(locale, 'adminTitle'),
  );

export const ErrorBoundary = AdminErrorBoundary;

function cloudflareLines(locale: Locale) {
  const numbers = numberFormat(locale);
  const n = (value: number) => numbers.format(value);
  const free = CLOUDFLARE_FREE_LIMITS;
  return [
    tPanel(locale, 'limitWorkers', {
      requests: n(free.workersRequestsPerDay),
      cpu: n(free.workersCpuMs),
    }),
    tPanel(locale, 'limitD1', {
      reads: n(free.d1ReadsPerDay),
      writes: n(free.d1WritesPerDay),
      storage: n(free.d1StorageGb),
    }),
    tPanel(locale, 'limitR2', {
      storage: n(free.r2StorageGb),
      reads: n(free.r2ReadsPerMonth),
      writes: n(free.r2WritesPerMonth),
    }),
    tPanel(locale, 'limitKv', { reads: n(free.kvReadsPerDay), writes: n(free.kvWritesPerDay) }),
  ];
}

export default function MareaPanel({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const numbers = numberFormat(locale);
  const { rows, sites, users } = loaderData;

  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-12">
      <MareaLogo />
      <h1 className="font-display text-2xl font-[560]">{tPanel(locale, 'title')}</h1>
      <p className={NOTE_CLASS}>{tPanel(locale, 'intro')}</p>
      <Card titleId="marea-usage" title={tPanel(locale, 'usageTitle')}>
        <ItemList>
          {rows.map((row) => (
            <Item key={row.key}>
              <p className="font-semibold">{tPanel(locale, ROW_LABELS[row.key])}</p>
              <p className="tabular-nums">
                {row.limit === null
                  ? tPanel(locale, 'usedOnly', { used: numbers.format(row.used) })
                  : tPanel(locale, 'usageOf', {
                      used: numbers.format(row.used),
                      limit: numbers.format(row.limit),
                    })}
              </p>
              {row.percent === null ? null : (
                <p className="flex flex-wrap items-center gap-2 tabular-nums">
                  {tPanel(locale, 'percent', { percent: numbers.format(row.percent) })}
                  <Pill tone={STATE_TONES[row.state]}>
                    {tPanel(locale, STATE_LABELS[row.state])}
                  </Pill>
                </p>
              )}
            </Item>
          ))}
        </ItemList>
      </Card>
      <Card titleId="marea-counts" title={tPanel(locale, 'countsTitle')}>
        <StatGrid>
          <Stat term={tPanel(locale, 'rowSites')} value={numbers.format(sites)} />
          <Stat term={tPanel(locale, 'rowUsers')} value={numbers.format(users)} />
        </StatGrid>
      </Card>
      <Card titleId="marea-cloudflare" title={tPanel(locale, 'cloudflareTitle')}>
        <p className={NOTE_CLASS}>{tPanel(locale, 'cloudflareNote')}</p>
        <ItemList>
          {cloudflareLines(locale).map((line) => (
            <Item key={line}>
              <p>{line}</p>
            </Item>
          ))}
        </ItemList>
      </Card>
    </main>
  );
}

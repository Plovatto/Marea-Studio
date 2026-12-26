import { createTranslator, visitorData } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { Link } from 'react-router';
import { panelHome } from '../admin/plans-panel.server.ts';
import {
  AdminErrorBoundary,
  adminMeta,
  formatCount,
  formatMoney,
  MODULE_NAMES,
  t,
} from '../admin/panel-ui.tsx';
import { Card, Stat, StatGrid } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { tStats } from '../admin/statistics-chart.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelHome(session.user.id, params.siteId),
);

const tVisitor = createTranslator(visitorData);

const COUNT_LABELS = {
  active: 'homeActive',
  trial: 'homeTrial',
  past_due: 'homePastDue',
  pending: 'homeWaiting',
} as const;

const COUNTED = ['active', 'trial', 'past_due', 'pending'] as const;

type Cards = Route.ComponentProps['loaderData']['cards'];

type PlansHome = NonNullable<Cards['plans']>;

function PlansCard({ home }: Readonly<{ home: PlansHome }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-plans" className="grid gap-3">
      <h2 id="card-plans" className="text-lg font-bold">
        {t(locale, MODULE_NAMES.plans)}
      </h2>
      <StatGrid>
        <Stat term={t(locale, 'homeMonthly')} value={formatMoney(locale, home.monthlyMinor)} />
        {COUNTED.map((status) => (
          <Stat
            key={status}
            term={t(locale, COUNT_LABELS[status])}
            value={home.byStatus[status] ?? 0}
          />
        ))}
        <Stat term={t(locale, 'homeOverdueCharges')} value={home.overdueCharges} />
        <Stat term={t(locale, 'homePendingCharges')} value={home.pendingCharges} />
      </StatGrid>
    </section>
  );
}

type ContactHome = NonNullable<Cards['contact']>;

function ContactCard({ home }: Readonly<{ home: ContactHome }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-contact" className="grid gap-3">
      <h2 id="card-contact" className="text-lg font-bold">
        {t(locale, MODULE_NAMES.contact)}
      </h2>
      <StatGrid>
        <Stat term={t(locale, 'homeMessagesNew')} value={formatCount(locale, home.unread)} />
        <Stat term={t(locale, 'homeMessagesTotal')} value={formatCount(locale, home.total)} />
      </StatGrid>
    </section>
  );
}

function MailingCard({ total }: Readonly<{ total: number }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-mailing" className="grid gap-3">
      <h2 id="card-mailing" className="text-lg font-bold">
        {t(locale, MODULE_NAMES.mailing)}
      </h2>
      <StatGrid>
        <Stat term={t(locale, 'homeMailingTotal')} value={formatCount(locale, total)} />
      </StatGrid>
    </section>
  );
}

function TestimonialsCard({ counts }: Readonly<{ counts: { pending: number; approved: number } }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-testimonials" className="grid gap-3">
      <h2 id="card-testimonials" className="text-lg font-bold">
        {t(locale, MODULE_NAMES.testimonials)}
      </h2>
      <StatGrid>
        <Stat
          term={t(locale, 'homeTestimonialsPending')}
          value={formatCount(locale, counts.pending)}
        />
        <Stat
          term={t(locale, 'homeTestimonialsApproved')}
          value={formatCount(locale, counts.approved)}
        />
      </StatGrid>
    </section>
  );
}

function BookingHomeCard({ counts }: Readonly<{ counts: { pending: number; upcoming: number } }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-booking" className="grid gap-3">
      <h2 id="card-booking" className="text-lg font-bold">
        {t(locale, MODULE_NAMES.booking)}
      </h2>
      <StatGrid>
        <Stat term={t(locale, 'homeBookingPending')} value={formatCount(locale, counts.pending)} />
        <Stat
          term={t(locale, 'homeBookingUpcoming')}
          value={formatCount(locale, counts.upcoming)}
        />
      </StatGrid>
    </section>
  );
}

function StatisticsCard({ totals }: Readonly<{ totals: { visits: number; clicks: number } }>) {
  const locale = useLocale();
  const numbers = new Intl.NumberFormat(locale);
  return (
    <section aria-labelledby="card-statistics" className="grid gap-3">
      <h2 id="card-statistics" className="text-lg font-bold">
        {t(locale, MODULE_NAMES.statistics)}
      </h2>
      <StatGrid>
        <Stat term={tStats(locale, 'homeVisits')} value={numbers.format(totals.visits)} />
        <Stat term={tStats(locale, 'homeClicks')} value={numbers.format(totals.clicks)} />
      </StatGrid>
    </section>
  );
}

function attentionItems(cards: Cards) {
  return [
    {
      path: '/assinantes',
      label: 'homeAttentionPastDue',
      count: cards.plans?.byStatus.past_due ?? 0,
      capped: false,
    },
    {
      path: '/cobrancas',
      label: 'homeOverdueCharges',
      count: cards.plans?.overdueCharges ?? 0,
      capped: false,
    },
    {
      path: '/mensagens',
      label: 'homeMessagesNew',
      count: cards.contact?.unread ?? 0,
      capped: true,
    },
    {
      path: '/depoimentos',
      label: 'homeTestimonialsPending',
      count: cards.testimonials?.pending ?? 0,
      capped: true,
    },
    {
      path: '/agenda',
      label: 'homeBookingPending',
      count: cards.booking?.pending ?? 0,
      capped: true,
    },
  ] as const;
}

function AttentionCard({ siteId, cards }: Readonly<{ siteId: string; cards: Cards }>) {
  const locale = useLocale();
  const items = attentionItems(cards).filter((item) => item.count > 0);
  return (
    <Card titleId="card-attention" title={t(locale, 'homeAttentionTitle')}>
      {items.length === 0 ? (
        <p className="font-semibold text-actx">{t(locale, 'homeAttentionNone')}</p>
      ) : (
        <ul className="grid gap-2">
          {items.map((item) => (
            <li key={item.path}>
              <Link
                to={`${adminPath(siteId)}${item.path}`}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-3 py-2 hover:bg-s2"
              >
                <span className="min-w-0 font-semibold wrap-anywhere">{t(locale, item.label)}</span>
                <span className="font-bold tabular-nums">
                  {item.capped ? formatCount(locale, item.count) : item.count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function VisitorDataCard({ siteId }: Readonly<{ siteId: string }>) {
  const locale = useLocale();
  return (
    <Card titleId="card-visitor-data" title={tVisitor(locale, 'title')}>
      <p>{tVisitor(locale, 'homeText')}</p>
      <Link
        to={`${adminPath(siteId)}/privacidade`}
        className="inline-flex min-h-11 items-center font-semibold underline"
      >
        {tVisitor(locale, 'title')}
      </Link>
    </Card>
  );
}

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function Admin({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { cards, formsClosed, modules, siteId } = loaderData;

  return (
    <PanelShell siteId={siteId} name={loaderData.name} modules={modules}>
      {modules.length === 0 ? (
        <Card title={t(locale, 'homeEmptyTitle')} titleId="card-empty">
          <p>{t(locale, 'homeEmptyBody')}</p>
        </Card>
      ) : null}
      {formsClosed ? (
        <Card title={t(locale, 'homeFormsClosedTitle')} titleId="card-forms-closed">
          <p role="status">{t(locale, 'homeFormsClosedBody')}</p>
        </Card>
      ) : null}
      {cards.plans || cards.contact || cards.testimonials || cards.booking ? (
        <AttentionCard siteId={siteId} cards={cards} />
      ) : null}
      {cards.plans ? <PlansCard home={cards.plans} /> : null}
      {cards.contact ? <ContactCard home={cards.contact} /> : null}
      {cards.mailing === undefined ? null : <MailingCard total={cards.mailing} />}
      {cards.testimonials ? <TestimonialsCard counts={cards.testimonials} /> : null}
      {cards.booking ? <BookingHomeCard counts={cards.booking} /> : null}
      {cards.statistics ? <StatisticsCard totals={cards.statistics} /> : null}
      {loaderData.role === 'owner' ? <VisitorDataCard siteId={siteId} /> : null}
    </PanelShell>
  );
}

import type { LoaderFunctionArgs } from 'react-router';
import { panelHome } from '../admin/plans-panel.server.ts';
import {
  AdminErrorBoundary,
  adminMeta,
  formatMoney,
  MODULE_NAMES,
  PanelShell,
  t,
} from '../admin/panel-ui.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelHome(session.user.id, params.siteId),
);

const COUNT_LABELS = {
  active: 'homeActive',
  trial: 'homeTrial',
  past_due: 'homePastDue',
  pending: 'homeWaiting',
} as const;

const COUNTED = ['active', 'trial', 'past_due', 'pending'] as const;

type PlansHome = NonNullable<Route.ComponentProps['loaderData']['cards']['plans']>;

function PlansCard({ home }: Readonly<{ home: PlansHome }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-plans" className="grid gap-3">
      <h2 id="card-plans" className="font-display text-xl font-[560]">
        {t(locale, MODULE_NAMES.plans)}
      </h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt>{t(locale, 'homeMonthly')}</dt>
          <dd className="font-display text-xl">{formatMoney(locale, home.monthlyMinor)}</dd>
        </div>
        {COUNTED.map((status) => (
          <div key={status}>
            <dt>{t(locale, COUNT_LABELS[status])}</dt>
            <dd className="font-display text-xl">{home.byStatus[status] ?? 0}</dd>
          </div>
        ))}
        <div>
          <dt>{t(locale, 'homeOverdueCharges')}</dt>
          <dd className="font-display text-xl">{home.overdueCharges}</dd>
        </div>
        <div>
          <dt>{t(locale, 'homePendingCharges')}</dt>
          <dd className="font-display text-xl">{home.pendingCharges}</dd>
        </div>
      </dl>
    </section>
  );
}

type ContactHome = NonNullable<Route.ComponentProps['loaderData']['cards']['contact']>;

function ContactCard({ home }: Readonly<{ home: ContactHome }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-contact" className="grid gap-3">
      <h2 id="card-contact" className="font-display text-xl font-[560]">
        {t(locale, MODULE_NAMES.contact)}
      </h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt>{t(locale, 'homeMessagesNew')}</dt>
          <dd className="font-display text-xl">{home.unread}</dd>
        </div>
        <div>
          <dt>{t(locale, 'homeMessagesTotal')}</dt>
          <dd className="font-display text-xl">{home.total}</dd>
        </div>
      </dl>
    </section>
  );
}

function MailingCard({ total }: Readonly<{ total: number }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="card-mailing" className="grid gap-3">
      <h2 id="card-mailing" className="font-display text-xl font-[560]">
        {t(locale, MODULE_NAMES.mailing)}
      </h2>
      <dl>
        <dt>{t(locale, 'homeMailingTotal')}</dt>
        <dd className="font-display text-xl">{total}</dd>
      </dl>
    </section>
  );
}

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function Admin({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { cards, modules } = loaderData;

  return (
    <PanelShell siteId={loaderData.siteId} name={loaderData.name} modules={modules}>
      {modules.length === 0 ? (
        <section className="grid gap-2">
          <h2 className="font-display text-xl font-[560]">{t(locale, 'homeEmptyTitle')}</h2>
          <p>{t(locale, 'homeEmptyBody')}</p>
        </section>
      ) : null}
      {cards.plans ? <PlansCard home={cards.plans} /> : null}
      {cards.contact ? <ContactCard home={cards.contact} /> : null}
      {cards.mailing === undefined ? null : <MailingCard total={cards.mailing} />}
    </PanelShell>
  );
}

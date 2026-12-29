import { formatDuration } from '@marea/i18n';
import { adminPath, NAV_BUTTON, STATISTICS_RANGES } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { Link } from 'react-router';
import { Card, Item, ItemList, NOTE_CLASS, Stat, StatGrid } from '../admin/panel-kit.tsx';
import { AdminErrorBoundary, adminMeta } from '../admin/panel-ui.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { panelStatistics } from '../admin/statistics-panel.server.ts';
import { StatisticsChart, tStats } from '../admin/statistics-chart.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import { numberFormat } from '../lib/number-format.ts';
import type { Route } from './+types/admin-statistics.ts';

export const loader = guarded('authenticated', ({ params, request }: LoaderFunctionArgs, session) =>
  panelStatistics(session.user.id, params.siteId, new URL(request.url).searchParams.get('dias')),
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

const RANGE_LINK =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-4 font-semibold';

export default function AdminStatistics({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, range, days, paused, totals, buttons } = loaderData;
  const numbers = numberFormat(locale);
  const empty = totals.visits === 0 && totals.clicks === 0;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      <p className={NOTE_CLASS}>{tStats(locale, 'utcNote')}</p>
      <nav aria-label={tStats(locale, 'rangeLabel')} className="flex flex-wrap gap-2">
        {STATISTICS_RANGES.map((option) => (
          <Link
            key={option}
            to={`${adminPath(siteId)}/estatisticas?dias=${String(option)}`}
            aria-current={option === range ? 'page' : undefined}
            className={`${RANGE_LINK} ${option === range ? 'border-actx bg-acbg text-actx' : 'border-line-strong bg-surface text-ink'}`}
          >
            {tStats(locale, 'rangeOption', { duration: formatDuration(locale, 'day', option) })}
          </Link>
        ))}
      </nav>
      {paused ? (
        <p role="status" className="rounded-xl border border-er p-3 text-er">
          {tStats(locale, 'paused')}
        </p>
      ) : null}
      <StatGrid>
        <Stat term={tStats(locale, 'visits')} value={numbers.format(totals.visits)} />
        <Stat term={tStats(locale, 'clicks')} value={numbers.format(totals.clicks)} />
      </StatGrid>
      {empty ? (
        <p className={NOTE_CLASS}>{tStats(locale, 'empty')}</p>
      ) : (
        <StatisticsChart locale={locale} days={days} />
      )}
      <Card titleId="statistics-buttons" title={tStats(locale, 'buttonsTitle')}>
        {buttons.length === 0 ? (
          <p className={NOTE_CLASS}>{tStats(locale, 'buttonsEmpty')}</p>
        ) : (
          <ItemList>
            {buttons.map((button) => (
              <Item key={button.id}>
                <p className="font-semibold wrap-anywhere">
                  {button.text ?? tStats(locale, 'buttonRemoved')}
                </p>
                {button.id === NAV_BUTTON && button.text !== null ? (
                  <p className={NOTE_CLASS}>{tStats(locale, 'buttonNav')}</p>
                ) : null}
                {button.section ? <p className={NOTE_CLASS}>{button.section}</p> : null}
                <p className="tabular-nums">
                  {tStats(locale, 'buttonClicks', { count: numbers.format(button.clicks) })}
                </p>
              </Item>
            ))}
          </ItemList>
        )}
      </Card>
    </PanelShell>
  );
}

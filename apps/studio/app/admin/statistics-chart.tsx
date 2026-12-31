import { createTranslator, statistics, type Locale } from '@marea/i18n';
import { numberFormat } from '../lib/number-format.ts';
import { Card } from './panel-kit.tsx';
import { formatDay } from './panel-ui.tsx';

export const tStats = createTranslator(statistics);

interface DayTotals {
  day: string;
  visits: number;
  clicks: number;
}

const SLOT = 10;
const BAR = 7;
const TOP = 4;
const FLOOR = 98;
const DRAW = FLOOR - TOP;

const heightOf = (value: number, max: number) =>
  value === 0 ? 0 : Math.max(1, (value / max) * DRAW);

interface ChartProps {
  locale: Locale;
  days: readonly DayTotals[];
}

export function StatisticsChart({ locale, days }: Readonly<ChartProps>) {
  const numbers = numberFormat(locale);
  const max = Math.max(1, ...days.flatMap((entry) => [entry.visits, entry.clicks]));
  const first = days[0];
  const last = days.at(-1);
  const line = days
    .map(
      (entry, index) =>
        `${String(index * SLOT + SLOT / 2)},${String(FLOOR - heightOf(entry.clicks, max))}`,
    )
    .join(' ');
  return (
    <Card titleId="statistics-chart" title={tStats(locale, 'chartTitle')}>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 bg-actx" />
          {tStats(locale, 'visits')}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-0.5 w-5 bg-ink" />
          {tStats(locale, 'clicks')}
        </span>
        <span>{tStats(locale, 'chartMax', { max: numbers.format(max) })}</span>
      </p>
      <svg
        role="img"
        aria-label={tStats(locale, 'chartLabel', {
          from: formatDay(locale, first?.day ?? ''),
          to: formatDay(locale, last?.day ?? ''),
        })}
        viewBox={`0 0 ${String(days.length * SLOT)} 100`}
        preserveAspectRatio="none"
        className="h-48 w-full rounded-lg bg-s3"
      >
        <line
          x1="0"
          x2={days.length * SLOT}
          y1={FLOOR}
          y2={FLOOR}
          className="stroke-line-strong [vector-effect:non-scaling-stroke]"
        />
        {days.map((entry, index) => (
          <rect
            key={entry.day}
            x={index * SLOT + (SLOT - BAR) / 2}
            y={FLOOR - heightOf(entry.visits, max)}
            width={BAR}
            height={heightOf(entry.visits, max)}
            className="fill-actx"
          />
        ))}
        <polyline
          points={line}
          fill="none"
          className="stroke-s3 [stroke-linejoin:round] [stroke-width:7px] [vector-effect:non-scaling-stroke]"
        />
        <polyline
          points={line}
          fill="none"
          className="stroke-ink stroke-2 [vector-effect:non-scaling-stroke]"
        />
      </svg>
      <p className="flex justify-between gap-2 text-[13px] text-muted" aria-hidden="true">
        <span>{formatDay(locale, first?.day ?? '')}</span>
        <span>{formatDay(locale, last?.day ?? '')}</span>
      </p>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          {tStats(locale, 'tableToggle')}
        </summary>
        <div
          role="region"
          tabIndex={0}
          aria-label={tStats(locale, 'tableLabel')}
          className="max-h-80 overflow-auto rounded-lg border border-line"
        >
          <table className="w-full border-collapse text-sm tabular-nums">
            <thead className="sticky top-0 bg-surface text-left">
              <tr>
                <th scope="col" className="p-2 font-semibold">
                  {tStats(locale, 'dayColumn')}
                </th>
                <th scope="col" className="p-2 text-right font-semibold">
                  {tStats(locale, 'visits')}
                </th>
                <th scope="col" className="p-2 text-right font-semibold">
                  {tStats(locale, 'clicks')}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((entry) => (
                <tr key={entry.day} className="border-t border-line">
                  <th scope="row" className="p-2 text-left font-normal">
                    {formatDay(locale, entry.day)}
                  </th>
                  <td className="p-2 text-right">{numbers.format(entry.visits)}</td>
                  <td className="p-2 text-right">{numbers.format(entry.clicks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}

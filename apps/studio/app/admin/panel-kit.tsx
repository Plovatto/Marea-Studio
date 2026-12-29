import type { ReactNode } from 'react';

export const FIELD_CLASS =
  'min-h-11 rounded-xl border border-line-strong bg-surface px-3 text-base text-ink';

export const SECONDARY_BUTTON =
  'min-h-11 rounded-xl border border-line-strong bg-surface px-4 font-semibold text-ink hover:bg-s2 motion-reduce:transition-none';

const PILL_TONES = {
  ok: 'bg-acbg text-actx',
  neutral: 'bg-s2 text-text-2',
  alert: 'border border-er bg-surface text-er',
} as const;

export type PillTone = keyof typeof PILL_TONES;

export function Pill({ tone, children }: Readonly<{ tone: PillTone; children: ReactNode }>) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold ${PILL_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Card({
  titleId,
  title,
  children,
}: Readonly<{ titleId?: string; title?: ReactNode; children: ReactNode }>) {
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className="grid min-w-0 content-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm"
    >
      {title ? (
        <h2 id={titleId} className="text-[15px] font-bold">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

export function StatGrid({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11.5rem),1fr))] gap-3">
      {children}
    </dl>
  );
}

export function HomeCard({
  id,
  title,
  children,
}: Readonly<{ id: string; title: string; children: ReactNode }>) {
  return (
    <section aria-labelledby={`card-${id}`} className="grid gap-3">
      <h2 id={`card-${id}`} className="text-lg font-bold">
        {title}
      </h2>
      <StatGrid>{children}</StatGrid>
    </section>
  );
}

export function Stat({ term, value }: Readonly<{ term: string; value: string | number }>) {
  return (
    <div className="grid min-w-0 gap-1.5 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <dt className="text-[12.5px] font-medium text-muted wrap-anywhere">{term}</dt>
      <dd
        className={`${String(value).length > 10 ? 'text-2xl' : 'text-[28px]'} leading-tight font-bold tabular-nums`}
      >
        {value}
      </dd>
    </div>
  );
}

export function ItemList({ children }: Readonly<{ children: ReactNode }>) {
  return <ul className="grid min-w-0 gap-3">{children}</ul>;
}

export function Item({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <li className="grid min-w-0 gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      {children}
    </li>
  );
}

export const NOTE_CLASS = 'text-[13px] leading-relaxed text-muted';

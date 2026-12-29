import { bookingPanel, createTranslator, formatDuration, type Locale } from '@marea/i18n';
import { adminPath, LIMITS, type BookingTimeZone } from '@marea/schema';
import { guestChatLink } from '@marea/schema/booking-zone-country';
import type { LoaderFunctionArgs } from 'react-router';
import { Link } from 'react-router';
import { panelBooking } from '../admin/booking-panel.server.ts';
import {
  Item,
  ItemList,
  NOTE_CLASS,
  Pill,
  SECONDARY_BUTTON,
  type PillTone,
} from '../admin/panel-kit.tsx';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  Confirm,
  formatDay,
  label,
} from '../admin/panel-ui.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-booking.ts';

const tBooking = createTranslator(bookingPanel);

export const loader = guarded('authenticated', ({ params, request }: LoaderFunctionArgs, session) =>
  panelBooking(session.user.id, params.siteId, new URL(request.url).searchParams.get('dia')),
);

const STATUS_LABELS = {
  pending: 'statusPending',
  confirmed: 'statusConfirmed',
  declined: 'statusDeclined',
  canceled: 'statusCanceled',
  expired: 'statusExpired',
} as const;

const STATUS_TONES = {
  pending: 'alert',
  confirmed: 'ok',
  declined: 'neutral',
  canceled: 'neutral',
  expired: 'neutral',
} as const satisfies Record<keyof typeof STATUS_LABELS, PillTone>;

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

type Data = Route.ComponentProps['loaderData'];

type Entry = Data['pending']['bookings'][number];

const whenFormat = (locale: Locale, zone: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone });

interface Zone {
  name: BookingTimeZone;
  known: boolean;
}

interface CardProps {
  entry: Entry;
  siteId: string;
  day: string;
  zone: Zone;
}

function Contact({ entry, locale, zone }: Readonly<{ entry: Entry; locale: Locale; zone: Zone }>) {
  const greeting = zone.known
    ? tBooking(locale, 'whatsappHello', {
        name: entry.name,
        service: entry.serviceName,
        when: whenFormat(locale, zone.name).format(entry.start),
      })
    : tBooking(locale, 'whatsappHelloNoTime', { name: entry.name, service: entry.serviceName });
  const link = guestChatLink(entry.phone, zone.known ? zone.name : undefined, greeting);
  return (
    <>
      {entry.phone === '' ? null : (
        <p className="wrap-anywhere">
          <span className={NOTE_CLASS}>{tBooking(locale, 'phoneLabel')}: </span>
          {entry.phone}
        </p>
      )}
      {entry.email === '' ? null : (
        <p className="wrap-anywhere">
          <span className={NOTE_CLASS}>{tBooking(locale, 'emailLabel')}: </span>
          {entry.email}
        </p>
      )}
      {link === undefined ? null : (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={tBooking(locale, 'whatsappTalkAria', { name: entry.name })}
          className={`${SECONDARY_BUTTON} inline-flex items-center justify-self-start`}
        >
          {tBooking(locale, 'whatsappTalk')}
        </a>
      )}
    </>
  );
}

function Actions({ entry, siteId, day }: Readonly<Omit<CardProps, 'zone'>>) {
  const locale = useLocale();
  const act = { siteId, to: '/agenda/acao' } as const;
  const fields = { bookingId: entry.id, dia: day };
  if (entry.expired) {
    return (
      <p className={NOTE_CLASS}>
        {tBooking(locale, 'expiredNote', {
          duration: formatDuration(locale, 'hour', LIMITS.bookingPendingHours),
        })}
      </p>
    );
  }
  if (entry.status === 'pending') {
    return (
      <div
        role="group"
        aria-label={tBooking(locale, 'actionsLabel', { name: entry.name })}
        className="grid gap-2"
      >
        {entry.startPassed ? (
          <p className={NOTE_CLASS}>{tBooking(locale, 'startPassed')}</p>
        ) : (
          <ActionForm {...act} fields={{ ...fields, action: 'approve' }} submit="bookingApprove" />
        )}
        <ActionForm {...act} fields={{ ...fields, action: 'decline' }} submit="bookingDecline" />
      </div>
    );
  }
  if (entry.status === 'confirmed') {
    return (
      <div
        role="group"
        aria-label={tBooking(locale, 'actionsLabel', { name: entry.name })}
        className="grid gap-2"
      >
        <ActionForm {...act} fields={{ ...fields, action: 'cancel' }} submit="bookingCancel">
          <Confirm text="bookingConfirmCancel" />
        </ActionForm>
      </div>
    );
  }
  return null;
}

function BookingItem({ entry, siteId, day, zone }: Readonly<CardProps>) {
  const locale = useLocale();
  const shown = entry.expired ? 'expired' : entry.status;
  const format = whenFormat(locale, zone.name);
  return (
    <Item>
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <Pill tone={label(STATUS_TONES, shown)}>
          {tBooking(locale, label(STATUS_LABELS, shown))}
        </Pill>
        <time dateTime={new Date(entry.start).toISOString()}>{format.format(entry.start)}</time>
      </p>
      <p className="font-semibold wrap-anywhere">
        {tBooking(locale, 'slot', { service: entry.serviceName, minutes: entry.minutes })}
      </p>
      <p className="wrap-anywhere">{entry.name}</p>
      <Contact entry={entry} locale={locale} zone={zone} />
      <p className={NOTE_CLASS}>
        {tBooking(locale, 'received', { when: format.format(entry.createdAt) })}
      </p>
      <Actions entry={entry} siteId={siteId} day={day} />
    </Item>
  );
}

function BookingList({
  list,
  siteId,
  day,
  zone,
  empty,
}: Readonly<{
  list: Data['pending'];
  siteId: string;
  day: string;
  zone: Zone;
  empty: 'pendingEmpty' | 'dayEmpty';
}>) {
  const locale = useLocale();
  return (
    <>
      {list.bookings.length === 0 ? <p className={NOTE_CLASS}>{tBooking(locale, empty)}</p> : null}
      <ItemList>
        {list.bookings.map((entry) => (
          <BookingItem key={entry.id} entry={entry} siteId={siteId} day={day} zone={zone} />
        ))}
      </ItemList>
      {list.more ? (
        <p className={NOTE_CLASS}>{tBooking(locale, 'more', { max: LIMITS.bookingPageSize })}</p>
      ) : null}
    </>
  );
}

const NAV_LINK = `${SECONDARY_BUTTON} inline-flex items-center`;

export default function AdminBooking({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, day, today, previous, next, pending, schedule } = loaderData;
  const zone = { name: loaderData.zone, known: loaderData.zoneKnown };
  const base = `${adminPath(siteId)}/agenda`;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      <p className={NOTE_CLASS}>{tBooking(locale, 'note', { zone: zone.name })}</p>
      <section aria-labelledby="booking-pending" className="grid gap-3">
        <h2 id="booking-pending" className="text-lg font-bold">
          {tBooking(locale, 'pendingTitle')}
        </h2>
        <BookingList list={pending} siteId={siteId} day={day} zone={zone} empty="pendingEmpty" />
      </section>
      <section aria-labelledby="booking-day" className="grid gap-3">
        <h2 id="booking-day" className="text-lg font-bold">
          {tBooking(locale, 'dayTitle', { day: formatDay(locale, day) })}
        </h2>
        <nav aria-label={tBooking(locale, 'dayNav')} className="flex flex-wrap gap-2">
          {previous === undefined ? null : (
            <Link to={`${base}?dia=${previous}`} className={NAV_LINK}>
              {tBooking(locale, 'dayPrev')}
            </Link>
          )}
          {day === today ? null : (
            <Link to={base} className={NAV_LINK}>
              {tBooking(locale, 'dayToday')}
            </Link>
          )}
          {next === undefined ? null : (
            <Link to={`${base}?dia=${next}`} className={NAV_LINK}>
              {tBooking(locale, 'dayNext')}
            </Link>
          )}
        </nav>
        <BookingList list={schedule} siteId={siteId} day={day} zone={zone} empty="dayEmpty" />
      </section>
    </PanelShell>
  );
}

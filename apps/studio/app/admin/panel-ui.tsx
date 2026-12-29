import type { PanelModuleId } from '@marea/apps-kit';
import { admin, createTranslator, type Locale } from '@marea/i18n';
import { adminPath, LIMITS, SUBSCRIPTION_CURRENCY } from '@marea/schema';
import { MareaLogo } from '@marea/ui';
import type { ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Link,
  useLocation,
  useParams,
  useRouteError,
  useSearchParams,
} from 'react-router';
import { useLocale } from '../components/use-locale.ts';
import { numberFormat } from '../lib/number-format.ts';
import { pageTitle } from '../lib/page-title.ts';
import { SECONDARY_BUTTON } from './panel-kit.tsx';

export const t = createTranslator(admin);

export const adminMeta = ({ matches }: Readonly<{ matches: Parameters<typeof pageTitle>[0] }>) =>
  pageTitle(matches, (locale) => t(locale, 'adminTitle'));

export const MODULE_NAMES = {
  plans: 'modulePlans',
  contact: 'moduleContact',
  mailing: 'moduleMailing',
  testimonials: 'moduleTestimonials',
  booking: 'moduleBooking',
  statistics: 'moduleStatistics',
} as const satisfies Record<PanelModuleId, string>;

export const SUBSCRIBER_LABELS = {
  pending: 'statusPending',
  trial: 'statusTrial',
  active: 'statusActive',
  past_due: 'statusPastDue',
  canceled: 'statusCanceled',
} as const;

export const CHARGE_LABELS = {
  pending: 'chargePending',
  paid: 'chargePaid',
  overdue: 'chargeOverdue',
  refunded: 'chargeRefunded',
  canceled: 'chargeCanceled',
} as const;

export const MESSAGE_LABELS = {
  new: 'msgStatusNew',
  read: 'msgStatusRead',
  handled: 'msgStatusHandled',
} as const;

export const CYCLE_LABELS = { month: 'cycleMonth', year: 'cycleYear' } as const;

export const formatMoney = (
  locale: Locale,
  amountMinor: number,
  currency: string = SUBSCRIPTION_CURRENCY,
) => numberFormat(locale, { style: 'currency', currency }).format(amountMinor / 100);

export const formatCount = (locale: Locale, total: number) => {
  const numbers = numberFormat(locale);
  return total > LIMITS.panelHomeCount
    ? `${numbers.format(LIMITS.panelHomeCount)}+`
    : numbers.format(total);
};

export const utcStamp = (locale: Locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'long', timeZone: 'UTC' });

export function usePageCursor() {
  const [params] = useSearchParams();
  return params.get('antes');
}

export const formatDay = (locale: Locale, isoDate: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

export function label<M extends Readonly<Record<string, string>>>(map: M, key: string) {
  return map[key as keyof M] as M[keyof M];
}

interface ActionFormProps {
  siteId: string;
  back?: string;
  to?: string;
  fields: Readonly<Record<string, string>>;
  submit:
    | 'actExtraDays'
    | 'actFreeMonth'
    | 'actChangePlan'
    | 'actCancel'
    | 'actChargeAgain'
    | 'actRefund'
    | 'msgMarkRead'
    | 'msgMarkHandled'
    | 'msgDelete'
    | 'mailingRemove'
    | 'testimonialApprove'
    | 'testimonialRefuse'
    | 'testimonialDelete'
    | 'bookingApprove'
    | 'bookingDecline'
    | 'bookingCancel';
  children?: ReactNode;
}

export function ActionForm({
  siteId,
  back,
  to = '/acao',
  fields,
  submit,
  children,
}: Readonly<ActionFormProps>) {
  const locale = useLocale();
  return (
    <form
      method="post"
      action={`${adminPath(siteId)}${to}`}
      className="flex min-w-0 max-w-full flex-wrap items-end gap-2 [&_input[type=number]]:w-24"
    >
      {back ? <input type="hidden" name="back" value={back} /> : null}
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <button type="submit" className={SECONDARY_BUTTON}>
        {t(locale, submit)}
      </button>
    </form>
  );
}

export function Confirm({
  text,
  field = 'confirm',
}: Readonly<{
  text:
    | 'actConfirmCancel'
    | 'actConfirmRefund'
    | 'actConfirmDelete'
    | 'actConfirmRefuseLive'
    | 'bookingConfirmCancel';
  field?: 'confirm' | 'live';
}>) {
  const locale = useLocale();
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name={field} value="yes" required className="size-5" />
      {t(locale, text)}
    </label>
  );
}

export function AdminErrorBoundary() {
  const error = useRouteError();
  const { siteId } = useParams();
  const { pathname } = useLocation();
  const locale = useLocale();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const panelPath =
    missing && siteId !== undefined && pathname.replace(/\/$/u, '') !== adminPath(siteId)
      ? adminPath(siteId)
      : null;
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-12">
      <MareaLogo />
      <h1 className="font-display text-2xl font-[560]">
        {t(locale, missing ? 'notFoundTitle' : 'errorTitle')}
      </h1>
      <p>{t(locale, missing ? 'notFoundText' : 'errorText')}</p>
      <nav aria-label={t(locale, 'adminTitle')} className="flex flex-wrap gap-4">
        {panelPath ? (
          <Link
            to={panelPath}
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            {t(locale, 'notFoundPanel')}
          </Link>
        ) : null}
        <Link to="/" className="inline-flex min-h-11 items-center font-semibold underline">
          {t(locale, 'adminBack')}
        </Link>
      </nav>
    </main>
  );
}

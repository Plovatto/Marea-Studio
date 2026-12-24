import type { PanelModuleId } from '@marea/apps-kit';
import { admin, createTranslator, ERROR_CODES, translateError, type Locale } from '@marea/i18n';
import { adminPath } from '@marea/schema';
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
import { pageTitle } from '../lib/page-title.ts';

export const t = createTranslator(admin);

export const adminMeta = ({ matches }: Readonly<{ matches: Parameters<typeof pageTitle>[0] }>) =>
  pageTitle(matches, (locale) => t(locale, 'adminTitle'));

const HOME_TAB = { path: '', label: 'panelNavHome' } as const;

const MODULE_TABS = {
  plans: [
    { path: '/assinantes', label: 'panelNavSubscribers' },
    { path: '/cobrancas', label: 'panelNavCharges' },
    { path: '/ajustes', label: 'panelNavSettings' },
  ],
  contact: [{ path: '/mensagens', label: 'panelNavMessages' }],
  mailing: [{ path: '/lista', label: 'panelNavMailing' }],
} as const satisfies Record<PanelModuleId, readonly { path: string; label: string }[]>;

export const MODULE_NAMES = {
  plans: 'modulePlans',
  contact: 'moduleContact',
  mailing: 'moduleMailing',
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

export const formatMoney = (locale: Locale, amountMinor: number) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' }).format(amountMinor / 100);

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

function Outcome() {
  const locale = useLocale();
  const [params] = useSearchParams();
  const error = ERROR_CODES.find((code) => code === params.get('erro'));
  if (error) {
    return (
      <p role="alert" data-error={error} className="font-semibold">
        {translateError(locale, error)}
      </p>
    );
  }
  return params.get('feito') ? <p role="status">{t(locale, 'actDone')}</p> : null;
}

interface ShellProps {
  siteId: string;
  name: string;
  modules: readonly PanelModuleId[];
  children: ReactNode;
}

export function PanelShell({ siteId, name, modules, children }: Readonly<ShellProps>) {
  const locale = useLocale();
  const tabs: readonly (typeof HOME_TAB | (typeof MODULE_TABS)[PanelModuleId][number])[] = [
    HOME_TAB,
    ...modules.flatMap((id) => [...MODULE_TABS[id]]),
  ];
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-12">
      <MareaLogo />
      <h1 className="font-display text-2xl font-[560] wrap-anywhere">
        {t(locale, 'adminTitle')}: {name}
      </h1>
      <nav aria-label={t(locale, 'adminTitle')} className="flex flex-wrap gap-4">
        {tabs.map((tab) => (
          <Link key={tab.path} to={`${adminPath(siteId)}${tab.path}`} className="underline">
            {t(locale, tab.label)}
          </Link>
        ))}
      </nav>
      <Outcome />
      {children}
      <Link to="/" className="underline">
        {t(locale, 'adminBack')}
      </Link>
    </main>
  );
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
    | 'mailingRemove';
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
      className="flex flex-wrap items-end gap-2"
    >
      {back ? <input type="hidden" name="back" value={back} /> : null}
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <button type="submit" className="rounded border border-line px-3 py-1">
        {t(locale, submit)}
      </button>
    </form>
  );
}

export function Confirm({
  text,
}: Readonly<{ text: 'actConfirmCancel' | 'actConfirmRefund' | 'actConfirmDelete' }>) {
  const locale = useLocale();
  return (
    <label className="flex items-center gap-1">
      <input type="checkbox" name="confirm" value="yes" required />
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
          <Link to={panelPath} className="underline">
            {t(locale, 'notFoundPanel')}
          </Link>
        ) : null}
        <Link to="/" className="underline">
          {t(locale, 'adminBack')}
        </Link>
      </nav>
    </main>
  );
}

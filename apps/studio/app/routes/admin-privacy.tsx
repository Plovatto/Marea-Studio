import { adminPath } from '@marea/schema';
import { createTranslator, translateError, visitorData } from '@marea/i18n';
import { Button, Field } from '@marea/ui';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { Form } from 'react-router';
import { Card, NOTE_CLASS, SECONDARY_BUTTON } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { AdminErrorBoundary, adminMeta, utcStamp } from '../admin/panel-ui.tsx';
import {
  findVisitor,
  panelPrivacy,
  privacyForm,
  type VisitorRow,
} from '../admin/privacy-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-privacy.ts';

const t = createTranslator(visitorData);

export const loader = guarded('recent', ({ params, request }: LoaderFunctionArgs, session) =>
  panelPrivacy(session.user.id, params.siteId, new URL(request.url).searchParams),
);

export const action = guarded('recent', async ({ request, params }: ActionFunctionArgs, session) =>
  findVisitor(session.user.id, params.siteId, await privacyForm(request)),
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

type Result = NonNullable<Route.ComponentProps['loaderData']['result']>;

function HiddenLookup({
  lookup,
  page,
}: Readonly<{ lookup: Readonly<Record<string, string>>; page: number }>) {
  return (
    <>
      {Object.entries(lookup).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input type="hidden" name="page" value={page} />
    </>
  );
}

function Outcome({ result }: Readonly<{ result: Result }>) {
  const locale = useLocale();
  return (
    <Card titleId="card-result" title={t(locale, 'resultTitle')}>
      <p role="status">{t(locale, 'resultDeleted', { count: result.deleted })}</p>
      {result.kept > 0 ? <p>{t(locale, 'resultKept', { count: result.kept })}</p> : null}
      {result.testimonials > 0 ? <p>{t(locale, 'copyWarning')}</p> : null}
      {result.subscribers > 0 ? <p>{t(locale, 'asaasNote')}</p> : null}
      {result.more ? <p>{t(locale, 'resultMore')}</p> : null}
    </Card>
  );
}

function RowItem({ row }: Readonly<{ row: VisitorRow }>) {
  const locale = useLocale();
  const stamp = utcStamp(locale);
  return (
    <li className="grid gap-1 rounded-xl border border-line bg-canvas p-3">
      <label className="flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          name="pick"
          value={`${row.kind}:${row.id}`}
          disabled={row.protected}
          aria-label={t(locale, 'selectRow', { title: row.title })}
          className="mt-1 size-5"
        />
        <span className="grid min-w-0 gap-0.5">
          <span className="text-xs text-muted">
            {t(locale, row.kind)} · {stamp.format(row.at)}
          </span>
          <span className="font-semibold wrap-anywhere">{row.title}</span>
          <span className="text-sm wrap-anywhere">{row.detail}</span>
        </span>
      </label>
      {row.protected ? <p className={NOTE_CLASS}>{t(locale, 'subscriberKept')}</p> : null}
      {row.copied ? <p className={NOTE_CLASS}>{t(locale, 'copyWarning')}</p> : null}
    </li>
  );
}

type Found = Extract<NonNullable<Route.ComponentProps['actionData']>, { ok: true }>;

function Found({ found, base, cap }: Readonly<{ found: Found; base: string; cap: number }>) {
  const locale = useLocale();
  const sent = { email: found.lookup.email, phone: found.lookup.phone, name: found.lookup.name };
  return (
    <Card
      titleId="card-found"
      title={`${t(locale, 'results')} · ${t(locale, 'pageLabel', { page: found.lookup.page + 1 })}`}
    >
      {found.rows.length === 0 ? <p className={NOTE_CLASS}>{t(locale, 'nothing')}</p> : null}
      {found.scanLimited ? <p className={NOTE_CLASS}>{t(locale, 'scanLimited')}</p> : null}
      {found.more ? <p className={NOTE_CLASS}>{t(locale, 'more', { max: cap })}</p> : null}
      {found.rows.length > 0 ? <RowsForms found={found} sent={sent} base={base} /> : null}
      {found.more ? (
        <Form method="post">
          <HiddenLookup lookup={sent} page={found.lookup.page + 1} />
          <button type="submit" className={SECONDARY_BUTTON}>
            {t(locale, 'nextPage')}
          </button>
        </Form>
      ) : null}
    </Card>
  );
}

function RowsForms({
  found,
  sent,
  base,
}: Readonly<{ found: Found; sent: Readonly<Record<string, string>>; base: string }>) {
  const locale = useLocale();
  return (
    <>
      <form method="post" action={`${base}/baixar`}>
        <HiddenLookup lookup={sent} page={found.lookup.page} />
        <button type="submit" className={SECONDARY_BUTTON}>
          {t(locale, 'download')}
        </button>
      </form>
      <form method="post" action={`${base}/apagar`} className="grid gap-3">
        <HiddenLookup lookup={sent} page={found.lookup.page} />
        <p className={NOTE_CLASS}>{t(locale, 'selectNote')}</p>
        <ul className="grid gap-2">
          {found.rows.map((row) => (
            <RowItem key={`${row.kind}:${row.id}`} row={row} />
          ))}
        </ul>
        <h3 className="font-bold">{t(locale, 'eraseTitle')}</h3>
        <p className={NOTE_CLASS}>{t(locale, 'eraseWarning')}</p>
        {found.rows.some((row) => row.kind === 'subscribers') ? (
          <p className={NOTE_CLASS}>{t(locale, 'asaasNote')}</p>
        ) : null}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="confirm" value="yes" required className="size-5" />
          {t(locale, 'eraseConfirm')}
        </label>
        <Button type="submit" variant="secondary">
          {t(locale, 'erase')}
        </Button>
      </form>
    </>
  );
}

export default function AdminPrivacy({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, cap, retention, result } = loaderData;
  const base = `${adminPath(siteId)}/privacidade`;
  const found = actionData?.ok ? actionData : undefined;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules} title={t(locale, 'title')}>
      <p className={NOTE_CLASS}>{t(locale, 'intro')}</p>
      <p className={NOTE_CLASS}>{t(locale, 'scope')}</p>
      <p className={NOTE_CLASS}>{t(locale, 'retention', retention)}</p>
      {result ? <Outcome result={result} /> : null}
      <Card titleId="card-find" title={t(locale, 'find')}>
        <Form method="post" className="grid gap-3">
          <Field
            label={t(locale, 'emailLabel')}
            name="email"
            type="email"
            autoComplete="off"
            maxLength={254}
          />
          <Field
            label={t(locale, 'phoneLabel')}
            name="phone"
            type="tel"
            autoComplete="off"
            maxLength={30}
          />
          <Field label={t(locale, 'nameLabel')} name="name" autoComplete="off" maxLength={80} />
          <Button type="submit">{t(locale, 'find')}</Button>
        </Form>
        {actionData && !actionData.ok ? (
          <p role="alert" data-error={actionData.error} className="font-semibold text-er">
            {translateError(locale, actionData.error)}
          </p>
        ) : null}
      </Card>
      {found ? <Found found={found} base={base} cap={cap} /> : null}
    </PanelShell>
  );
}

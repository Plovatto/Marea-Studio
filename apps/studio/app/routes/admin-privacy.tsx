import { adminPath } from '@marea/schema';
import { createTranslator, translateError, visitorData } from '@marea/i18n';
import { Button, Field } from '@marea/ui';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { Form } from 'react-router';
import { Card, NOTE_CLASS, SECONDARY_BUTTON, Stat, StatGrid } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { AdminErrorBoundary, adminMeta } from '../admin/panel-ui.tsx';
import { findVisitor, panelPrivacy } from '../admin/privacy-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-privacy.ts';

const t = createTranslator(visitorData);

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelPrivacy(session.user.id, params.siteId),
);

export const action = guarded(
  'authenticated',
  async ({ request, params }: ActionFunctionArgs, session) =>
    findVisitor(session.user.id, params.siteId, Object.fromEntries(await request.formData())),
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

const KINDS = ['mailing', 'bookings', 'messages', 'testimonials'] as const;

function HiddenLookup({ lookup }: Readonly<{ lookup: Record<string, string> }>) {
  return Object.entries(lookup).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

export default function AdminPrivacy({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, cap, retention } = loaderData;
  const base = `${adminPath(siteId)}/privacidade`;
  const found = actionData?.ok ? actionData : undefined;
  const total = found ? KINDS.reduce((sum, kind) => sum + found.counts[kind], 0) : 0;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules} title={t(locale, 'title')}>
      <p className={NOTE_CLASS}>{t(locale, 'intro')}</p>
      <p className={NOTE_CLASS}>{t(locale, 'scope')}</p>
      <p className={NOTE_CLASS}>{t(locale, 'retention', retention)}</p>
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
      {found ? (
        <Card titleId="card-found" title={t(locale, 'results')}>
          <StatGrid>
            {KINDS.map((kind) => (
              <Stat key={kind} term={t(locale, kind)} value={found.counts[kind]} />
            ))}
          </StatGrid>
          {total === 0 ? <p className={NOTE_CLASS}>{t(locale, 'nothing')}</p> : null}
          {found.more ? <p className={NOTE_CLASS}>{t(locale, 'more', { max: cap })}</p> : null}
          {total > 0 ? (
            <>
              <form method="post" action={`${base}/baixar`}>
                <HiddenLookup lookup={found.lookup} />
                <button type="submit" className={SECONDARY_BUTTON}>
                  {t(locale, 'download')}
                </button>
              </form>
              <form method="post" action={`${base}/apagar`} className="grid gap-3">
                <h3 className="font-bold">{t(locale, 'eraseTitle')}</h3>
                <p className={NOTE_CLASS}>{t(locale, 'eraseWarning')}</p>
                <HiddenLookup lookup={found.lookup} />
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="confirm" value="yes" required className="size-5" />
                  {t(locale, 'eraseConfirm')}
                </label>
                <Button type="submit" variant="secondary">
                  {t(locale, 'erase')}
                </Button>
              </form>
            </>
          ) : null}
        </Card>
      ) : null}
    </PanelShell>
  );
}

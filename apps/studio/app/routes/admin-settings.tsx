import type { LoaderFunctionArgs } from 'react-router';
import { panelSettings } from '../admin/plans-panel.server.ts';
import { Card, NOTE_CLASS } from '../admin/panel-kit.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { AdminErrorBoundary, adminMeta, t } from '../admin/panel-ui.tsx';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-settings.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  panelSettings(session.user.id, params.siteId),
);

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminSettings({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { asaas, canManage } = loaderData;

  return (
    <PanelShell siteId={loaderData.siteId} name={loaderData.name} modules={loaderData.modules}>
      <Card titleId="card-asaas" title={t(locale, 'setAsaasTitle')}>
        <p>
          {asaas
            ? t(locale, 'setAsaasConnected', {
                environment: t(
                  locale,
                  asaas.environment === 'sandbox' ? 'envSandbox' : 'envProduction',
                ),
                last4: asaas.last4,
              })
            : t(locale, 'setAsaasNone')}
        </p>
        {canManage ? null : <p className={NOTE_CLASS}>{t(locale, 'readOnlyNote')}</p>}
      </Card>
    </PanelShell>
  );
}

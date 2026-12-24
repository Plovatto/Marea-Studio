import type { LoaderFunctionArgs } from 'react-router';
import { panelSettings } from '../admin/plans-panel.server.ts';
import { AdminErrorBoundary, adminMeta, PanelShell, t } from '../admin/panel-ui.tsx';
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
      <section className="grid gap-2">
        <h2 className="font-display text-xl font-[560]">{t(locale, 'setAsaasTitle')}</h2>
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
        {canManage ? null : <p>{t(locale, 'readOnlyNote')}</p>}
      </section>
    </PanelShell>
  );
}

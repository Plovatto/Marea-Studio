import { ASAAS_ENVIRONMENTS } from '@marea/apps-kit';
import { apps, createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { data, redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from 'react-router';
import { asaasStatus, connectAsaas, disconnectAsaas } from '../apps/asaas.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';
import { KeyForm, KeySteps } from '../components/key-form.tsx';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { pageTitle } from '../lib/page-title.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';
import type { Route } from './+types/asaas.ts';

const t = createTranslator(apps);
const tStudio = createTranslator(studio);

const STEPS = ['asaasStep1', 'asaasStep2', 'asaasStep3', 'asaasStep4'] as const;

const ENVIRONMENT_LABELS = { sandbox: 'asaasSandbox', production: 'asaasProduction' } as const;

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  asaasStatus(session.user.id, params.siteId),
);

export const action = guarded(
  'recent',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const fields = await readFormUpTo(request, LIMITS.asaasFormBytes);
    if (!fields) return refuseLargeForm();
    const back = `/editar/${ownedSiteId(params.siteId)}/asaas`;
    if (fields.intent === 'remove') {
      await disconnectAsaas(session.user.id, params.siteId);
      return redirect(back);
    }
    const result = await connectAsaas(session.user.id, params.siteId, {
      apiKey: fields.apiKey,
      environment: fields.environment,
    });
    if (result.ok) return redirect(back);
    const status = result.error === 'request.rate_limited' ? 429 : 400;
    return data({ error: result.error }, { status });
  },
);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => tStudio(locale, 'titleAsaas'));

export default function Asaas({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'asaasTitle')}</h1>
      <p>{t(locale, 'asaasIntro')}</p>
      <KeySteps items={STEPS.map((step) => t(locale, step))} />
      <KeyForm
        locale={locale}
        status={
          loaderData.connected
            ? t(locale, 'asaasConnected', {
                environment: t(locale, ENVIRONMENT_LABELS[loaderData.environment]),
                tail: loaderData.last4,
              })
            : null
        }
        error={actionData?.error}
        connected={loaderData.connected}
        text={(suffix) => t(locale, `asaasKey${suffix}`)}
        maxLength={300}
      >
        <fieldset className="grid gap-1">
          <legend>{t(locale, 'asaasEnvLabel')}</legend>
          {ASAAS_ENVIRONMENTS.map((environment) => (
            <label key={environment} className="flex items-center gap-2">
              <input
                type="radio"
                name="environment"
                value={environment}
                defaultChecked={environment === 'sandbox'}
              />
              {t(locale, ENVIRONMENT_LABELS[environment])}
            </label>
          ))}
        </fieldset>
      </KeyForm>
    </Page>
  );
}

import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { redirect, data, type ActionFunctionArgs, type LoaderFunctionArgs } from 'react-router';
import { connectKey, disconnectKey, keyStatus } from '../ai/key.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { KeyForm, KeySteps } from '../components/key-form.tsx';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { pageTitle } from '../lib/page-title.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';
import type { Route } from './+types/ai-key.ts';

const t = createTranslator(studio);

const STEPS = ['aiKeyStep1', 'aiKeyStep2', 'aiKeyStep3', 'aiKeyStep4', 'aiKeyStep5'] as const;

export const loader = guarded('authenticated', async (_args: LoaderFunctionArgs, session) =>
  keyStatus(session.user.id),
);

export const action = guarded('recent', async ({ request }: ActionFunctionArgs, session) => {
  const fields = await readFormUpTo(request, LIMITS.aiKeyFormBytes);
  if (!fields) return refuseLargeForm();
  if (fields.intent === 'remove') {
    await disconnectKey(session.user.id);
    return redirect('/ia/chave');
  }
  const result = await connectKey(session.user.id, { apiKey: fields.apiKey });
  if (result.ok) return redirect('/ia/chave');
  const status = result.error === 'request.rate_limited' ? 429 : 400;
  return data({ error: result.error }, { status });
});

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'titleAiKey'));

export default function AiKey({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'aiKeyTitle')}</h1>
      <p>{t(locale, 'aiKeyIntro')}</p>
      <p role="note" className="rounded-lg border border-line p-3 text-sm">
        {t(locale, 'aiKeyPrivacy')}
      </p>
      <KeySteps items={STEPS.map((step) => t(locale, step))} />
      <KeyForm
        locale={locale}
        status={
          loaderData.connected ? t(locale, 'aiKeyConnected', { tail: loaderData.last4 }) : null
        }
        error={actionData?.error}
        connected={loaderData.connected}
        text={(suffix) => t(locale, `aiKey${suffix}`)}
        maxLength={200}
      />
    </Page>
  );
}

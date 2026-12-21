import { createTranslator, studio, translateError } from '@marea/i18n';
import { Button, Field } from '@marea/ui';
import {
  Form,
  redirect,
  data,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { connectKey, disconnectKey, keyStatus } from '../ai/key.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/ai-key.ts';

const t = createTranslator(studio);

const STEPS = ['aiKeyStep1', 'aiKeyStep2', 'aiKeyStep3', 'aiKeyStep4', 'aiKeyStep5'] as const;

export const loader = guarded('authenticated', async (_args: LoaderFunctionArgs, session) =>
  keyStatus(session.user.id),
);

export const action = guarded('recent', async ({ request }: ActionFunctionArgs, session) => {
  const fields = Object.fromEntries(await request.formData());
  if (fields.intent === 'remove') {
    await disconnectKey(session.user.id);
    return redirect('/ia/chave');
  }
  const result = await connectKey(session.user.id, { apiKey: fields.apiKey });
  if (result.ok) return redirect('/ia/chave');
  const status = result.error === 'request.rate_limited' ? 429 : 400;
  return data({ error: result.error }, { status });
});

export default function AiKey({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'aiKeyTitle')}</h1>
      <p>{t(locale, 'aiKeyIntro')}</p>
      <p role="note" className="rounded-lg border border-line p-3 text-sm">
        {t(locale, 'aiKeyPrivacy')}
      </p>
      <ol className="grid list-decimal gap-1 pl-5">
        {STEPS.map((step) => (
          <li key={step}>{t(locale, step)}</li>
        ))}
      </ol>
      {loaderData.connected ? (
        <p role="status" className="font-semibold">
          {t(locale, 'aiKeyConnected', { tail: loaderData.last4 })}
        </p>
      ) : null}
      {actionData ? (
        <p role="alert" data-error={actionData.error} className="font-semibold">
          {translateError(locale, actionData.error)}
        </p>
      ) : null}
      <Form method="post" reloadDocument className="grid gap-3">
        <Field
          label={t(locale, loaderData.connected ? 'aiKeyReplaceLabel' : 'aiKeyLabel')}
          name="apiKey"
          type="password"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={200}
          required
        />
        <Button type="submit">
          {t(locale, loaderData.connected ? 'aiKeyReplace' : 'aiKeyConnect')}
        </Button>
      </Form>
      {loaderData.connected ? (
        <Form method="post" reloadDocument className="grid">
          <input type="hidden" name="intent" value="remove" />
          <Button type="submit" variant="secondary">
            {t(locale, 'aiKeyRemove')}
          </Button>
        </Form>
      ) : null}
    </Page>
  );
}

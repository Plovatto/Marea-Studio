import { createTranslator, studio, translateError } from '@marea/i18n';
import { Button, Field } from '@marea/ui';
import { Form, redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from 'react-router';
import { LanguageSelect } from '../components/language-select.tsx';
import { LegalLinks } from '../components/legal-document.tsx';
import { useLocale } from '../components/use-locale.ts';
import { Page } from '../components/page.tsx';
import { guarded, readSession } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { signIn, type SignInState } from '../auth/sign-in.server.ts';
import { Turnstile } from '../features/sign-in/index.ts';
import { pageTitle } from '../lib/page-title.ts';
import type { Route } from './+types/sign-in.ts';

const t = createTranslator(studio);

export const loader = guarded('public', async (args: LoaderFunctionArgs) => {
  const url = new URL(args.request.url);
  if (!url.searchParams.has('reauth') && (await readSession(args))) throw redirect('/');
  return {
    siteKey: appEnv().TURNSTILE_SITE_KEY,
    googleFailed: url.searchParams.has('error'),
    reauth: url.searchParams.get('reauth') === '1',
  };
});

export const action = guarded('public', ({ request }: ActionFunctionArgs) => signIn(request));

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'titleSignIn'));

export default function SignIn({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();
  const state: SignInState = actionData ?? {};
  const error = state.error ?? (loaderData.googleFailed ? 'google.failed' : undefined);

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'signInTitle')}</h1>
      {loaderData.reauth ? (
        <p role="status" data-notice="reauth">
          {t(locale, 'reauthNotice')}
        </p>
      ) : null}
      {error ? (
        <p role="alert" data-error={error} className="font-semibold">
          {translateError(locale, error, state.params)}
        </p>
      ) : null}
      {state.email === undefined ? (
        <Form method="post" reloadDocument className="grid gap-3">
          <input type="hidden" name="intent" value="send" />
          <Field
            label={t(locale, 'emailLabel')}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <Turnstile siteKey={loaderData.siteKey} />
          <Button type="submit">{t(locale, 'sendCode')}</Button>
        </Form>
      ) : (
        <Form method="post" reloadDocument className="grid gap-3">
          <p>{t(locale, 'codeSent', { email: state.email })}</p>
          <input type="hidden" name="intent" value="verify" />
          <input type="hidden" name="email" value={state.email} />
          <Field
            label={t(locale, 'codeLabel')}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{8}"
            maxLength={8}
            required
          />
          <Button type="submit">{t(locale, 'confirmCode')}</Button>
          <a href="/entrar?reauth=email" className="underline">
            {t(locale, 'changeEmail')}
          </a>
        </Form>
      )}
      <Form method="post" reloadDocument className="grid">
        <input type="hidden" name="intent" value="google" />
        <Button type="submit" variant="secondary">
          {t(locale, 'google')}
        </Button>
      </Form>
      {state.email === undefined ? <LanguageSelect /> : null}
      <LegalLinks />
    </Page>
  );
}

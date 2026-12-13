import { createTranslator, studio } from '@marea/i18n';
import { Form, redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from 'react-router';
import { guarded, readSession } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { signIn, type SignInState } from '../auth/sign-in.server.ts';
import type { Route } from './+types/sign-in.ts';

const t = createTranslator(studio);

export const loader = guarded('public', async (args: LoaderFunctionArgs) => {
  const url = new URL(args.request.url);
  if (!url.searchParams.has('reauth') && (await readSession(args))) throw redirect('/');
  return {
    siteKey: appEnv().TURNSTILE_SITE_KEY,
    googleFailed: url.searchParams.has('error'),
  };
});

export const action = guarded('public', ({ request }: ActionFunctionArgs) => signIn(request));

export default function SignIn({ loaderData, actionData }: Route.ComponentProps) {
  const state: SignInState = actionData ?? {};
  const error = state.error ?? (loaderData.googleFailed ? 'google_failed' : undefined);

  return (
    <main>
      <h1>{t('pt-BR', 'signInTitle')}</h1>
      {error ? (
        <p role="alert" data-error={error}>
          {t('pt-BR', error)}
        </p>
      ) : null}
      {state.email === undefined ? (
        <Form method="post" reloadDocument>
          <input type="hidden" name="intent" value="send" />
          <label htmlFor="email">{t('pt-BR', 'emailLabel')}</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          <div className="cf-turnstile" data-sitekey={loaderData.siteKey} />
          <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
          <button type="submit">{t('pt-BR', 'sendCode')}</button>
        </Form>
      ) : (
        <Form method="post" reloadDocument>
          <p>{t('pt-BR', 'codeSent', { email: state.email })}</p>
          <input type="hidden" name="intent" value="verify" />
          <input type="hidden" name="email" value={state.email} />
          <label htmlFor="code">{t('pt-BR', 'codeLabel')}</label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
          />
          <button type="submit">{t('pt-BR', 'confirmCode')}</button>
          <a href="/entrar?reauth=1">{t('pt-BR', 'changeEmail')}</a>
        </Form>
      )}
      <Form method="post" reloadDocument>
        <input type="hidden" name="intent" value="google" />
        <button type="submit">{t('pt-BR', 'google')}</button>
      </Form>
    </main>
  );
}

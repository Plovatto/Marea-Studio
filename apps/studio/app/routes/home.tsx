import { createTranslator, studio } from '@marea/i18n';
import { Form, type LoaderFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import type { Route } from './+types/home.ts';

const t = createTranslator(studio);

export const loader = guarded('authenticated', (_args: LoaderFunctionArgs, session) => ({
  email: session.user.email,
}));

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main>
      <p>{t('pt-BR', 'signedInAs', { email: loaderData.email })}</p>
      <Form method="post" action="/sair" reloadDocument>
        <button type="submit">{t('pt-BR', 'signOut')}</button>
      </Form>
    </main>
  );
}

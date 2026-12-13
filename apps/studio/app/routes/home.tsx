import { createTranslator, studio } from '@marea/i18n';
import { Button } from '@marea/ui';
import { Form, type LoaderFunctionArgs } from 'react-router';
import { LanguageSelect } from '../components/language-select.tsx';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { guarded } from '../auth/guard.server.ts';
import type { Route } from './+types/home.ts';

const t = createTranslator(studio);

export const loader = guarded('authenticated', (_args: LoaderFunctionArgs, session) => ({
  email: session.user.email,
}));

export default function Home({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();

  return (
    <Page>
      <p>{t(locale, 'signedInAs', { email: loaderData.email })}</p>
      <Form method="post" action="/sair" reloadDocument className="grid">
        <Button type="submit" variant="secondary">
          {t(locale, 'signOut')}
        </Button>
      </Form>
      <LanguageSelect />
    </Page>
  );
}

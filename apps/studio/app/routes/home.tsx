import { admin, createTranslator, domains, studio } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import { Button } from '@marea/ui';
import {
  Form,
  Link,
  redirect,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { CreateSiteForm } from '../components/create-site-form.tsx';
import { ChangeAddress, sendAddress } from '../features/address/index.ts';
import { RenameSite, sendRename } from '../features/rename/index.ts';
import { SignOutEverywhereForm, sendSignOut } from '../features/sign-out/index.ts';
import { LanguageSelect } from '../components/language-select.tsx';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { showKeyInvite } from '../ai/key.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { forgetNext, readNext } from '../auth/next.server.ts';
import { panelsOf } from '../admin/panel.server.ts';
import { createFromForm, sitesOf } from '../sites/sites.server.ts';
import { pageTitle } from '../lib/page-title.ts';
import type { Route } from './+types/home.ts';

const SIGN_OUT_ALL_PATH = '/sair/todos';

const t = createTranslator(studio);
const tAdmin = createTranslator(admin);
const tDomains = createTranslator(domains);

const STATUS = { draft: 'statusDraft', published: 'statusPublished' } as const;

export const loader = guarded('authenticated', async ({ request }: LoaderFunctionArgs, session) => {
  const next = readNext(request.headers.get('cookie'));
  if (next) throw redirect(next, { headers: { 'set-cookie': forgetNext } });
  const [sites, panels, keyInvite] = await Promise.all([
    sitesOf(session.user.id),
    panelsOf(session.user.id),
    showKeyInvite(session.user.id),
  ]);
  return { email: session.user.email, sites, panels, keyInvite };
});

export const action = guarded('authenticated', ({ request }: ActionFunctionArgs, session) =>
  createFromForm(request, session.user.id),
);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'titleHome'));

export default function Home({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'mySites')}</h1>
      {loaderData.sites.length === 0 ? (
        <p>{t(locale, 'noSites')}</p>
      ) : (
        <ul className="grid gap-3">
          {loaderData.sites.map((site) => (
            <li key={site.id} className="grid gap-1 rounded-lg border border-line p-4">
              <RenameSite
                locale={locale}
                name={site.name}
                rename={sendRename(`/renomear/${site.id}`)}
              />
              <ChangeAddress
                locale={locale}
                slug={site.slug}
                change={sendAddress(`/editar/${site.id}/endereco`)}
              />
              <span className="text-sm">{t(locale, STATUS[site.status])}</span>
              <Link to={`/editar/${site.id}`} className="font-semibold underline">
                {t(locale, 'editSite')}
              </Link>
              <Link to={`/editar/${site.id}/comecar`} className="underline">
                {t(locale, 'startLink')}
              </Link>
              <Link to={`/editar/${site.id}/equipe`} className="underline">
                {tAdmin(locale, 'teamLink')}
              </Link>
              <Link to={`/editar/${site.id}/dominios`} className="underline">
                {tDomains(locale, 'link')}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {loaderData.panels.length === 0 ? null : (
        <section className="grid gap-2">
          <h2 className="font-display text-xl font-[560]">{tAdmin(locale, 'panelsTitle')}</h2>
          <ul className="grid gap-1">
            {loaderData.panels.map((panel) => (
              <li key={panel.siteId} className="wrap-anywhere">
                <Link to={adminPath(panel.siteId)} className="underline">
                  {panel.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {loaderData.keyInvite ? (
        <section className="grid gap-2 rounded-lg border border-line p-4">
          <h2 className="font-display text-xl font-[560]">{t(locale, 'aiKeyInviteTitle')}</h2>
          <p>{t(locale, 'aiKeyInviteText')}</p>
          <Link to="/ia/chave" className="font-semibold underline">
            {t(locale, 'aiKeyInviteConnect')}
          </Link>
          <Form method="post" action="/ia/convite" reloadDocument className="grid">
            <Button type="submit" variant="secondary">
              {t(locale, 'aiKeyInviteLater')}
            </Button>
          </Form>
        </section>
      ) : null}
      <CreateSiteForm state={actionData} />
      <p className="wrap-anywhere">{t(locale, 'signedInAs', { email: loaderData.email })}</p>
      <Form method="post" action="/sair" reloadDocument className="grid">
        <Button type="submit" variant="secondary">
          {t(locale, 'signOut')}
        </Button>
      </Form>
      <SignOutEverywhereForm
        locale={locale}
        action={SIGN_OUT_ALL_PATH}
        signOut={sendSignOut(SIGN_OUT_ALL_PATH)}
        onDone={() => {
          window.location.assign('/entrar');
        }}
      />
      <LanguageSelect />
    </Page>
  );
}

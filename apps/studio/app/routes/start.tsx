import { createTranslator, studio } from '@marea/i18n';
import { useNavigate, type LoaderFunctionArgs } from 'react-router';
import { loadStart } from '../ai/start.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import { sendStart, StartScreen, startStyleUrl } from '../features/start/index.ts';
import { pageTitle } from '../lib/page-title.ts';
import type { Route } from './+types/start.ts';

const t = createTranslator(studio);

export const links = () => [{ rel: 'stylesheet', href: startStyleUrl }];

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  loadStart(session.user.id, params.siteId),
);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'titleStart'));

export default function StartPage({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const navigate = useNavigate();
  return (
    <StartScreen
      locale={locale}
      data={loaderData}
      start={sendStart(`/editar/${loaderData.id}/comecar/criar`)}
      onCreated={() => void navigate(`/editar/${loaderData.id}`)}
    />
  );
}

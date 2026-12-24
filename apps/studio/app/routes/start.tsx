import { createTranslator, studio } from '@marea/i18n';
import { useNavigate, type LoaderFunctionArgs } from 'react-router';
import { loadStart } from '../ai/start.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { AiMeter } from '../features/editor/index.ts';
import { sendStart, StartForm } from '../features/start/index.ts';
import { pageTitle } from '../lib/page-title.ts';
import type { Route } from './+types/start.ts';

const t = createTranslator(studio);

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  loadStart(session.user.id, params.siteId),
);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'titleStart'));

export default function StartPage({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const navigate = useNavigate();
  const { id, name, descriptionMin, descriptionMax, needsConfirm, aiUsage, aiKeyConnected } =
    loaderData;
  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'startTitle')}</h1>
      <p className="wrap-anywhere font-semibold">{name}</p>
      <p>{t(locale, 'startIntro')}</p>
      <AiMeter locale={locale} usage={aiUsage} keyConnected={aiKeyConnected} />
      <p role="note" className="rounded-lg border border-line p-3 text-sm">
        {t(locale, 'startReplaces')}
      </p>
      <StartForm
        locale={locale}
        siteId={id}
        descriptionMin={descriptionMin}
        descriptionMax={descriptionMax}
        needsConfirm={needsConfirm}
        usage={aiUsage}
        start={sendStart(`/editar/${id}/comecar/criar`)}
        onCreated={() => void navigate(`/editar/${id}`)}
      />
    </Page>
  );
}

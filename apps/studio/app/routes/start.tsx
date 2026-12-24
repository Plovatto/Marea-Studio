import { createTranslator, studio } from '@marea/i18n';
import { MareaLogo } from '@marea/ui';
import { useNavigate, type LoaderFunctionArgs } from 'react-router';
import { loadStart } from '../ai/start.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import { AiMeter } from '../features/editor/index.ts';
import { sendStart, StartForm, startStyleUrl } from '../features/start/index.ts';
import type { Route } from './+types/start.ts';

const t = createTranslator(studio);

export const links = () => [{ rel: 'stylesheet', href: startStyleUrl }];

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  loadStart(session.user.id, params.siteId),
);

export default function StartPage({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const navigate = useNavigate();
  const { id, name, descriptionMin, descriptionMax, needsConfirm, aiUsage, aiKeyConnected } =
    loaderData;
  return (
    <div className="start-screen">
      <div className="start-bg" aria-hidden="true" />
      <div className="start-content">
        <header className="start-header">
          <MareaLogo />
        </header>
        <main className="start-main">
          <div className="start-hero">
            <span className="start-pill">{name}</span>
            <h1 className="start-title">
              {t(locale, 'startHeroLead')}
              <em>{t(locale, 'startHeroAccent')}</em>
            </h1>
            <p className="start-lead">{t(locale, 'startIntro')}</p>
          </div>
          <div className="start-feedback start-meter">
            <AiMeter locale={locale} usage={aiUsage} keyConnected={aiKeyConnected} />
            <p role="note" className="start-note">
              {t(locale, 'startReplaces')}
            </p>
          </div>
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
        </main>
      </div>
    </div>
  );
}

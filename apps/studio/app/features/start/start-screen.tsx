import { createTranslator, studio, type Locale } from '@marea/i18n';
import { addressOf } from '@marea/schema';
import { MareaLogo } from '@marea/ui';
import { AiMeter } from '../../components/ai-meter.tsx';
import type { Purpose } from '../../lib/purpose.ts';
import { StartForm } from './start-form.tsx';
import type { Start } from './start.ts';

const t = createTranslator(studio);

export interface StartScreenData {
  id: string;
  name: string;
  slug: string;
  descriptionMin: number;
  descriptionMax: number;
  needsConfirm: boolean;
  aiUsage: { used: number; quota: number };
  aiKeyConnected: boolean;
  purpose: Purpose;
}

export function StartScreen({
  locale,
  data,
  start,
  onCreated,
}: Readonly<{ locale: Locale; data: StartScreenData; start: Start; onCreated: () => void }>) {
  const {
    id,
    name,
    slug,
    descriptionMin,
    descriptionMax,
    needsConfirm,
    aiUsage,
    aiKeyConnected,
    purpose,
  } = data;
  return (
    <div className="start-screen">
      <div className="start-bg" aria-hidden="true" />
      <div className="start-content">
        <header className="start-header">
          <MareaLogo />
          <a href={`/editar/${id}`} className="start-skip">
            {t(locale, 'startSkip')}
          </a>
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
            initialPurpose={purpose}
            start={start}
            onCreated={onCreated}
          />
        </main>
        <footer className="start-footer">
          {t(locale, 'startFooterLead')} <strong>{addressOf(slug)}</strong>{' '}
          {t(locale, 'startFooterTail')}
        </footer>
      </div>
    </div>
  );
}

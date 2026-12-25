import { createTranslator, statistics, type Locale } from '@marea/i18n';
import { adminPath, LIMITS, type Site } from '@marea/schema';
import { AppFrame } from './app-frame.tsx';

const t = createTranslator(statistics);

interface PanelProps {
  locale: Locale;
  siteId: string;
  entry: Site['apps']['statistics'];
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
}

export function StatisticsPanel({ locale, siteId, entry, actions, onBack }: Readonly<PanelProps>) {
  return (
    <AppFrame locale={locale} texts={t} entry={entry} actions={actions} onBack={onBack}>
      {() => (
        <div className="grid gap-3">
          <h4 className="font-semibold">{t(locale, 'settings')}</h4>
          <p className="text-muted">{t(locale, 'privacy')}</p>
          <p className="text-muted">
            {t(locale, 'limitNote', { max: LIMITS.statisticsPerSitePerDay })}
          </p>
          <p className="text-muted">{t(locale, 'afterPublish')}</p>
          <a
            href={`${adminPath(siteId)}/estatisticas`}
            className="inline-flex min-h-11 items-center underline"
          >
            {t(locale, 'openNumbers')}
          </a>
        </div>
      )}
    </AppFrame>
  );
}

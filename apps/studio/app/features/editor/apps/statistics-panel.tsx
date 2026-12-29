import { createTranslator, statistics, type Locale } from '@marea/i18n';
import { adminPath, LIMITS, type Site } from '@marea/schema';
import { AppFrame } from '../shared/app-frame.tsx';

const t = createTranslator(statistics);

interface PanelProps {
  locale: Locale;
  siteId: string;
  published: boolean;
  entry: Site['apps']['statistics'];
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
}

export function StatisticsPanel({
  locale,
  siteId,
  published,
  entry,
  actions,
  onBack,
}: Readonly<PanelProps>) {
  return (
    <AppFrame locale={locale} texts={t} entry={entry} actions={actions} onBack={onBack}>
      {() => (
        <div className="grid gap-3">
          <h4 className="font-semibold">{t(locale, 'settings')}</h4>
          <p className="text-muted">{t(locale, 'privacy')}</p>
          <p className="text-muted">
            {t(locale, 'limitNote', {
              max: new Intl.NumberFormat(locale).format(LIMITS.statisticsPerSitePerDay),
            })}
          </p>
          <p className="text-muted">{t(locale, 'afterPublish')}</p>
          {published ? (
            <a
              href={`${adminPath(siteId)}/estatisticas`}
              className="inline-flex min-h-11 items-center underline"
            >
              {t(locale, 'openNumbers')}
            </a>
          ) : null}
        </div>
      )}
    </AppFrame>
  );
}

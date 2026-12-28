import { apps, chrome, createTranslator, type Locale } from '@marea/i18n';
import { isSiteWideApp, APP_IDS, type AppId, type Site } from '@marea/schema';
import { APP_ICONS } from './app-icons.tsx';
import { cardOf } from './app-card-texts.ts';
import { Icon } from './view-controls.tsx';

const t = createTranslator(chrome);
const tApps = createTranslator(apps);

const SITE_APPS = APP_IDS.filter((app) => app === 'translation' || isSiteWideApp(app));

interface SitePanelProps {
  locale: Locale;
  site: Site;
  onOpen: (app: AppId) => void;
}

export function SitePanel({ locale, site, onOpen }: Readonly<SitePanelProps>) {
  return (
    <ul className="grid gap-2">
      {SITE_APPS.map((app) => {
        const { name } = cardOf(locale, app);
        const enabled = Boolean(site.apps[app]?.enabled);
        return (
          <li key={app} className="grid">
            <button
              type="button"
              aria-label={t(locale, 'siteOpen', { name })}
              onClick={() => {
                onOpen(app);
              }}
              className="flex w-full items-center gap-3 rounded-[14px] border border-line bg-surface p-[13px] text-left transition hover:border-actx focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid"
            >
              <span
                aria-hidden="true"
                className="grid size-10 flex-none place-items-center rounded-xl bg-acbg text-actx"
              >
                {APP_ICONS[app]}
              </span>
              <span className="grid min-w-0 flex-1 gap-[3px]">
                <span className="text-sm font-semibold">{name}</span>
                <span className="truncate text-xs text-muted">
                  {tApps(locale, enabled ? 'on' : 'off')}
                </span>
              </span>
              <span aria-hidden="true" className="flex-none text-muted">
                <Icon>
                  <path d="m9 6 6 6-6 6" />
                </Icon>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

import type { PanelModuleId } from '@marea/apps-kit';
import { ERROR_CODES, translateError } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import { MareaLogo } from '@marea/ui';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useSearchParams } from 'react-router';
import { useLocale } from '../components/use-locale.ts';
import { useUiTheme, useUiThemeChoice } from '../components/use-ui-theme.ts';
import { AssistantPanel, AssistantToggle } from './assistant-panel.tsx';
import { takeMainFocus, useAssistantState, wantsMainFocus } from './assistant-store.ts';
import { t } from './panel-ui.tsx';
import { useDrawerLayout } from './use-drawer-layout.ts';

type IconId =
  | 'home'
  | 'subscribers'
  | 'charges'
  | 'settings'
  | 'messages'
  | 'mailing'
  | 'testimonials'
  | 'booking'
  | 'statistics';

const ICON_PATHS: Record<IconId, readonly string[]> = {
  home: ['M3 11 12 4l9 7', 'M5 10v10h14V10'],
  subscribers: ['M3 5h18v16H3z', 'M3 10h18M8 3v4M16 3v4'],
  charges: ['M4 7h16l-1.5 11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z', 'M9 7a3 3 0 0 1 6 0'],
  settings: [
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  ],
  messages: ['M3 6h18v12H3z', 'm3 7 9 6 9-6'],
  mailing: ['M8 6h13M8 12h13M8 18h13', 'M3.5 6h.01M3.5 12h.01M3.5 18h.01'],
  testimonials: ['M4 5h16v11H9l-5 4z', 'M8 10h8'],
  booking: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  statistics: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
};

function NavIcon({ id }: Readonly<{ id: IconId }>) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {ICON_PATHS[id].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

interface Tab {
  path: string;
  label:
    | 'panelNavHome'
    | 'panelNavSubscribers'
    | 'panelNavCharges'
    | 'panelNavSettings'
    | 'panelNavMessages'
    | 'panelNavMailing'
    | 'panelNavTestimonials'
    | 'panelNavBooking'
    | 'panelNavStatistics';
  icon: IconId;
}

const HOME_TAB: Tab = { path: '', label: 'panelNavHome', icon: 'home' };

const MODULE_TABS = {
  plans: [
    { path: '/assinantes', label: 'panelNavSubscribers', icon: 'subscribers' },
    { path: '/cobrancas', label: 'panelNavCharges', icon: 'charges' },
    { path: '/ajustes', label: 'panelNavSettings', icon: 'settings' },
  ],
  contact: [{ path: '/mensagens', label: 'panelNavMessages', icon: 'messages' }],
  mailing: [{ path: '/lista', label: 'panelNavMailing', icon: 'mailing' }],
  testimonials: [{ path: '/depoimentos', label: 'panelNavTestimonials', icon: 'testimonials' }],
  booking: [{ path: '/agenda', label: 'panelNavBooking', icon: 'booking' }],
  statistics: [{ path: '/estatisticas', label: 'panelNavStatistics', icon: 'statistics' }],
} as const satisfies Record<PanelModuleId, readonly Tab[]>;

const LINK_BASE =
  'flex min-h-14 min-w-[4.75rem] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-center text-[11px] leading-tight font-semibold motion-reduce:transition-none lg:min-h-11 lg:min-w-0 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-start lg:text-sm';

function ThemeButton() {
  const locale = useLocale();
  const { theme, toggle, followsSystem } = useUiTheme(useUiThemeChoice());
  const text = t(locale, theme === 'dark' ? 'panelThemeToLight' : 'panelThemeToDark');
  return (
    <button
      type="button"
      aria-label={text}
      title={text}
      onClick={toggle}
      className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface hover:bg-s2 motion-reduce:transition-none"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {followsSystem || theme === 'dark' ? (
          <g className={followsSystem ? 'hidden dark:inline' : undefined}>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </g>
        ) : null}
        {followsSystem || theme === 'light' ? (
          <path
            className={followsSystem ? 'dark:hidden' : undefined}
            d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
          />
        ) : null}
      </svg>
    </button>
  );
}

function Outcome() {
  const locale = useLocale();
  const [params] = useSearchParams();
  const note = useRef<HTMLParagraphElement>(null);
  const error = ERROR_CODES.find((code) => code === params.get('erro'));
  const done = error === undefined && Boolean(params.get('feito'));
  useEffect(() => {
    if (error !== undefined || done) note.current?.focus();
  }, [error, done]);
  if (error) {
    return (
      <p
        ref={note}
        tabIndex={-1}
        role="alert"
        data-error={error}
        className="rounded-xl border border-er bg-surface p-3 font-semibold text-er"
      >
        {translateError(locale, error)}
      </p>
    );
  }
  return done ? (
    <p
      ref={note}
      tabIndex={-1}
      role="status"
      className="rounded-xl bg-acbg p-3 font-semibold text-actx"
    >
      {t(locale, 'actDone')}
    </p>
  ) : null;
}

interface ShellProps {
  siteId: string;
  name: string;
  modules: readonly PanelModuleId[];
  title?: string;
  children: ReactNode;
}

export function PanelShell({
  siteId,
  name,
  modules,
  title: heading,
  children,
}: Readonly<ShellProps>) {
  const locale = useLocale();
  const { pathname } = useLocation();
  const base = adminPath(siteId);
  const tabs: readonly Tab[] = [HOME_TAB, ...modules.flatMap((id) => [...MODULE_TABS[id]])];
  const current = tabs.find((tab) => tab.path !== '' && pathname.startsWith(`${base}${tab.path}`));
  const title = heading ?? t(locale, (current ?? HOME_TAB).label);
  const { open } = useAssistantState(siteId);
  const toggle = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const covered = useDrawerLayout() && open && modules.length > 0;

  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    if (takeMainFocus(pathname)) main.current?.focus();
    else if (wasOpen.current && !open && !wantsMainFocus()) toggle.current?.focus();
    wasOpen.current = open;
  }, [open, pathname]);

  return (
    <div data-panel-shell="" className="min-h-dvh bg-canvas text-ink lg:flex">
      <nav
        aria-label={t(locale, 'adminTitle')}
        inert={covered}
        className="fixed inset-x-0 bottom-0 z-20 flex gap-0.5 overflow-x-auto border-t border-line bg-surface p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] [scrollbar-width:thin] lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:justify-start lg:overflow-x-visible lg:overflow-y-auto lg:border-t-0 lg:border-r lg:p-3"
      >
        <div className="hidden px-2 pt-1 pb-4 lg:block">
          <MareaLogo />
        </div>
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={`${base}${tab.path}`}
            end={tab.path === ''}
            className={({ isActive }) =>
              `${LINK_BASE} ${isActive ? 'bg-acbg text-actx' : 'text-text-2 hover:bg-s2'}`
            }
          >
            <NavIcon id={tab.icon} />
            <span className="max-w-full truncate">{t(locale, tab.label)}</span>
          </NavLink>
        ))}
      </nav>
      <div inert={covered} className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur sm:px-7">
          <div className="min-w-0 flex-1">
            <div className="pb-1 lg:hidden">
              <MareaLogo />
            </div>
            <p className="text-xs text-muted wrap-anywhere">
              {t(locale, 'adminTitle')}: {name}
            </p>
            <h1 className="text-xl font-bold wrap-anywhere">{title}</h1>
          </div>
          {modules.length > 0 ? <AssistantToggle siteId={siteId} toggleRef={toggle} /> : null}
          <ThemeButton />
        </header>
        <main
          ref={main}
          tabIndex={-1}
          className="grid min-w-0 content-start gap-4 p-4 pb-28 sm:p-7 sm:pb-28 lg:pb-7 outline-none"
        >
          <Outcome />
          {children}
          <Link to="/" className="inline-flex min-h-11 items-center font-semibold underline">
            {t(locale, 'adminBack')}
          </Link>
        </main>
      </div>
      {open && modules.length > 0 ? <AssistantPanel siteId={siteId} modules={modules} /> : null}
    </div>
  );
}

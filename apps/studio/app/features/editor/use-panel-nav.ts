import { apps, assistant, chrome, createTranslator, studio } from '@marea/i18n';
import { APP_IDS, type AppId } from '@marea/schema';
import { useState } from 'react';
import { cardOf } from './apps/index.ts';
import type { EditorCore } from './editor-core.ts';
import type { GuideStep } from './guide-panel.tsx';
import type { PhoneSheets } from './phone/index.ts';
import type { SearchOption } from './shared/index.ts';

const t = createTranslator(studio);
const tAssistant = createTranslator(assistant);
const tApps = createTranslator(apps);
const tChrome = createTranslator(chrome);

interface PanelNavOptions {
  core: EditorCore;
  initial: EditorCore['site'];
  published: boolean;
  setPanelOpen: (open: boolean) => void;
  phoneSheets: PhoneSheets;
}

export function usePanelNav({
  core,
  initial,
  published,
  setPanelOpen,
  phoneSheets,
}: Readonly<PanelNavOptions>) {
  const { locale, site, select } = core;
  const [tab, setTab] = useState('page');
  const [openApp, setOpenApp] = useState<AppId | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const selectTab = (id: string) => {
    if (id !== tab) setOpenApp(null);
    setTab(id);
  };

  const showPanel = (id: string) => {
    selectTab(id);
    setPreviewing(false);
    setPanelOpen(true);
  };

  const showApp = (app: AppId) => {
    setTab('apps');
    setOpenApp(app);
    setPreviewing(false);
    setPanelOpen(true);
  };

  const hintOpen = (app: AppId) => {
    setOpenApp(app);
    phoneSheets.openApps(() => {
      setTab('apps');
      setPanelOpen(true);
    });
  };

  const togglePreview = () => {
    if (!previewing) select(null);
    setPreviewing((current) => !current);
  };

  const tabNames = {
    page: t(locale, 'tabPage'),
    add: t(locale, 'tabAdd'),
    appearance: t(locale, 'tabAppearance'),
    apps: tApps(locale, 'tabLabel'),
    site: tChrome(locale, 'tabSite'),
    assistant: tAssistant(locale, 'tabLabel'),
  };

  const searchOptions: SearchOption[] = [
    ...Object.entries(tabNames).map(([id, name]) => ({
      id,
      label: name,
      where: t(locale, 'panels'),
      go: () => {
        showPanel(id);
      },
    })),
    ...APP_IDS.map((app) => ({
      id: app,
      label: cardOf(locale, app).name,
      where: tabNames.apps,
      go: () => {
        showApp(app);
      },
    })),
  ];

  const guideSteps: GuideStep[] = [
    {
      id: 'colors',
      label: tChrome(locale, 'guideColors'),
      done: site.theme !== initial.theme,
      go: () => {
        showPanel('appearance');
      },
    },
    {
      id: 'add',
      label: tChrome(locale, 'guideAdd'),
      done: site.sections.length > initial.sections.length,
      go: () => {
        showPanel('add');
      },
    },
    {
      id: 'apps',
      label: tChrome(locale, 'guideApps'),
      done: APP_IDS.some((app) => site.apps[app]?.enabled),
      go: () => {
        showPanel('apps');
      },
    },
    {
      id: 'publish',
      label: tChrome(locale, 'guidePublish'),
      done: published,
      go: () => {
        document.querySelector<HTMLElement>('[data-publish]')?.focus();
      },
    },
  ];

  return {
    tab,
    selectTab,
    openApp,
    setOpenApp,
    previewing,
    showApp,
    hintOpen,
    togglePreview,
    searchOptions,
    guideSteps,
  };
}

export type PanelNav = ReturnType<typeof usePanelNav>;

import { lazyPanel } from './lazy-panel.tsx';

const appearance = lazyPanel(() => import('./appearance-panel.tsx').then((m) => m.AppearancePanel));
const apps = lazyPanel(() => import('./editor-apps.tsx').then((m) => m.EditorApps));
const assistant = lazyPanel(() => import('./assistant-panel.tsx').then((m) => m.AssistantPanel));
const freeElement = lazyPanel(() => import('./free-panel.tsx').then((m) => m.FreePanel));
const inspector = lazyPanel(() => import('./inspector.tsx').then((m) => m.Inspector));
const seo = lazyPanel(() => import('./seo-panel.tsx').then((m) => m.SeoPanel));
const site = lazyPanel(() => import('./site-panel.tsx').then((m) => m.SitePanel));
const translationPreview = lazyPanel(() =>
  import('./translation-preview.tsx').then((m) => m.TranslationPreview),
);

export const AppearancePanel = appearance.Panel;
export const EditorApps = apps.Panel;
export const AssistantPanel = assistant.Panel;
export const FreePanel = freeElement.Panel;
export const Inspector = inspector.Panel;
export const SeoPanel = seo.Panel;
export const SitePanel = site.Panel;
export const TranslationPreview = translationPreview.Panel;

export const preloadEditorPanels = () =>
  Promise.all([
    appearance.preload(),
    apps.preload(),
    assistant.preload(),
    freeElement.preload(),
    inspector.preload(),
    seo.preload(),
    site.preload(),
    translationPreview.preload(),
  ]);

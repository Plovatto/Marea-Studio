import { lazyPanel } from './lazy-panel.tsx';

const appearance = lazyPanel(() =>
  import('./appearance/appearance-panel.tsx').then((m) => m.AppearancePanel),
);
const apps = lazyPanel(() => import('./apps/editor-apps.tsx').then((m) => m.EditorApps));
const assistant = lazyPanel(() =>
  import('./assistant/assistant-panel.tsx').then((m) => m.AssistantPanel),
);
const freeElement = lazyPanel(() => import('./free/free-panel.tsx').then((m) => m.FreePanel));
const inspector = lazyPanel(() => import('./inspector.tsx').then((m) => m.Inspector));
const phoneLayout = lazyPanel(() => import('./phone-layout.tsx').then((m) => m.PhoneLayout));
const seo = lazyPanel(() => import('./seo/seo-panel.tsx').then((m) => m.SeoPanel));
const site = lazyPanel(() => import('./site-panel.tsx').then((m) => m.SitePanel));
const translationPreview = lazyPanel(() =>
  import('./translation/translation-preview.tsx').then((m) => m.TranslationPreview),
);

export const AppearancePanel = appearance.Panel;
export const EditorApps = apps.Panel;
export const AssistantPanel = assistant.Panel;
export const FreePanel = freeElement.Panel;
export const Inspector = inspector.Panel;
export const PhoneLayout = phoneLayout.Panel;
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
    phoneLayout.preload(),
    seo.preload(),
    site.preload(),
    translationPreview.preload(),
  ]);

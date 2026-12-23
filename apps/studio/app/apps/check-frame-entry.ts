import { loadTurnstile, startCheckFrame } from './check-frame-script.ts';

const container = document.getElementById('check');
const { siteKey, siteId, origin, theme, language } = container?.dataset ?? {};

if (container && siteKey && siteId && origin && theme && language) {
  void startCheckFrame(
    container,
    { siteKey, siteId, origin, theme, language },
    { self: window, parent: window.parent, loadApi: () => loadTurnstile(document) },
  );
}

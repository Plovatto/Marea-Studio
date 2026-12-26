import './dev-preamble.ts';
import {
  frameOfPage,
  mareEngineFrom,
  MareLoader,
  preloadParts,
  renderSite,
  startStatistics,
  SubscribeFrame,
} from '@marea/blocks';
import { provideSiteMessages, type SiteMessages } from '@marea/i18n';
import type { Site, SwitcherView } from '@marea/schema';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MARE_LIBRARY } from './mare-key.ts';

const data = document.getElementById('site-data');
const container = document.getElementById('root');
const texts = document.getElementById('site-texts');
const languages = document.getElementById('site-languages');

if (data && texts && container) {
  const site = JSON.parse(data.textContent) as Site;
  provideSiteMessages(site.i18n.main, JSON.parse(texts.textContent) as SiteMessages);
  const switcher = languages ? (JSON.parse(languages.textContent) as SwitcherView) : undefined;
  const library = container.dataset.mare ?? '';
  const loadMare = () =>
    import(library).then(() => mareEngineFrom(Reflect.get(globalThis, MARE_LIBRARY)));
  const frame = frameOfPage(document);
  const root = createRoot(container);
  void preloadParts(site.apps).then(() => {
    flushSync(() => {
      root.render(
        <SubscribeFrame value={frame}>
          <MareLoader value={loadMare}>
            {renderSite(site, site.i18n.main, undefined, switcher)}
          </MareLoader>
        </SubscribeFrame>,
      );
    });
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
    startStatistics(site, frame, document);
  });
}

import './dev-preamble.ts';
import {
  frameOfPage,
  ImageSources,
  mareEngineFrom,
  MareLoader,
  preloadParts,
  renderSite,
  startStatistics,
  SubscribeFrame,
} from '@marea/blocks';
import { parseSiteMessages, provideSiteMessages } from '@marea/i18n';
import type { Site, SwitcherView } from '@marea/schema';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MARE_LIBRARY } from './mare-key.ts';

const data = document.getElementById('site-data');
const container = document.getElementById('root');
const texts = document.getElementById('site-texts');
const languages = document.getElementById('site-languages');

if (data && container) {
  const site = JSON.parse(data.textContent) as Site;
  const messages = texts ? parseSiteMessages(texts.textContent) : undefined;
  if (messages) provideSiteMessages(site.i18n.main, messages);
  else console.error('the texts of the page are missing or invalid');
  const switcher = languages ? (JSON.parse(languages.textContent) as SwitcherView) : undefined;
  const library = container.dataset.mare ?? '';
  const loadMare = () =>
    import(library).then(() => mareEngineFrom(Reflect.get(globalThis, MARE_LIBRARY)));
  const frame = frameOfPage(document);
  const root = createRoot(container);
  const parts = preloadParts(site);
  const goToHash = () => document.getElementById(location.hash.slice(1))?.scrollIntoView();
  void parts.ready.then(() => {
    flushSync(() => {
      root.render(
        <SubscribeFrame value={frame}>
          <MareLoader value={loadMare}>
            <ImageSources root="/_img/" origin={container.dataset.images ?? ''}>
              {renderSite(site, site.i18n.main, undefined, switcher)}
            </ImageSources>
          </MareLoader>
        </SubscribeFrame>,
      );
    });
    queueMicrotask(() => {
      goToHash();
      startStatistics(site, frame, document);
      const placed = window.scrollY;
      void parts.settled.then(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (window.scrollY === placed) goToHash();
          });
        });
      });
    });
  });
}

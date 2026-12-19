import './dev-preamble.ts';
import { mareEngineFrom, MareLoader, renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MARE_LIBRARY } from './mare-key.ts';

const data = document.getElementById('site-data');
const container = document.getElementById('root');

if (data && container) {
  const site = JSON.parse(data.textContent) as Site;
  const library = container.dataset.mare ?? '';
  const loadMare = () =>
    import(library).then(() => mareEngineFrom(Reflect.get(globalThis, MARE_LIBRARY)));
  const root = createRoot(container);
  flushSync(() => {
    root.render(<MareLoader value={loadMare}>{renderSite(site, site.i18n.main)}</MareLoader>);
  });
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

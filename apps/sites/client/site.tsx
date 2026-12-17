import './dev-preamble.ts';
import { renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

const data = document.getElementById('site-data');
const container = document.getElementById('root');

if (data && container) {
  const site = JSON.parse(data.textContent) as Site;
  const root = createRoot(container);
  flushSync(() => {
    root.render(renderSite(site, site.i18n.main));
  });
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

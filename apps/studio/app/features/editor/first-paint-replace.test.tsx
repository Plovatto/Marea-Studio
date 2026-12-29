import { renderSite } from '@marea/blocks';
import { cleanup } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { site } from './render-editor.tsx';

afterEach(cleanup);

const PLACEHOLDER =
  '<div class="mb-site"><section class="mb-section" data-type="hero"><div class="mb-hero"><div class="mb-stack"><h1 class="mb-title">first paint</h1><p class="mb-lead">first lead</p></div></div></section></div>';

describe('first paint text in the page root', () => {
  it('is replaced by the real page when the script mounts, leaving one title', () => {
    const container = document.createElement('div');
    container.innerHTML = PLACEHOLDER;
    document.body.appendChild(container);
    const before = container.querySelector('h1');
    const root = createRoot(container);

    flushSync(() => {
      root.render(renderSite(site, site.i18n.main));
    });

    expect(before?.isConnected).toBe(false);
    expect(container.querySelectorAll('h1.mb-title')).toHaveLength(1);
    expect(container.textContent).not.toContain('first paint');
    expect(container.querySelectorAll('.mb-site')).toHaveLength(1);
    root.unmount();
    container.remove();
  });
});

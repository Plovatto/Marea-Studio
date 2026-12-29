import { renderSite, startStatistics } from '@marea/blocks';
import { enableSiteWide } from '@marea/apps-kit';
import { STATISTICS_PATH, type Site } from '@marea/schema';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { site } from '../render-editor.tsx';

const FRAME = 'https://studio.example/verificar/01890000-0000-7000-8000-000000000001';

const withApp = (target: Site = site): Site =>
  enableSiteWide(target, 'statistics', { label: 'a', message: 'b' });

type Fetcher = (url: URL, init: RequestInit) => Promise<Response>;

const sent = (fetcher: Mock<Fetcher>) =>
  fetcher.mock.calls.map(([url, init]) => ({
    url: String(url),
    init,
    body: JSON.parse(typeof init.body === 'string' ? init.body : '') as unknown,
  }));

const dataStats = () =>
  [...document.querySelectorAll('[data-stat]')].map((node) => node.getAttribute('data-stat'));

const clickStat = (id: string) => {
  const target = document.querySelector(`[data-stat="${id}"]`);
  if (!target) throw new Error(`no button ${id}`);
  fireEvent.click(target);
};

let fetcher: Mock<Fetcher>;
const stops: (() => void)[] = [];

const start = (target: Site, frame: string | undefined) => {
  stops.push(startStatistics(target, frame, document));
};

beforeEach(() => {
  fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('{"ok":true}', { status: 202 })));
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  cleanup();
  vi.unstubAllGlobals();
});

describe('buttons marked for counting', () => {
  it('marks the top menu button, the hero buttons and the call to action button, and nothing else', () => {
    render(<>{renderSite(withApp(), 'pt-BR', undefined, undefined, false)}</>);

    expect(dataStats()).toEqual(
      expect.arrayContaining(['nav', 'hero000001.cta', 'hero000001.cta2', 'cta0000001.button']),
    );
    expect(dataStats()).toHaveLength(4);
    expect(document.querySelectorAll('.mb-button')).not.toHaveLength(0);
  });
});

describe('the beacon of the published page', () => {
  it('sends nothing while the app is off or when the page has no frame', () => {
    render(<>{renderSite(site, 'pt-BR', undefined, undefined, false)}</>);

    start(site, FRAME);
    start(withApp(), undefined);
    clickStat('nav');

    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends one visit as soon as it starts, with no cookie, no credentials and a simple request', () => {
    render(<>{renderSite(withApp(), 'pt-BR', undefined, undefined, false)}</>);

    start(withApp(), FRAME);

    const [call] = sent(fetcher);
    expect(sent(fetcher)).toHaveLength(1);
    expect(call?.url).toBe(`https://studio.example${STATISTICS_PATH}`);
    expect(call?.body).toEqual({ kind: 'visit' });
    expect(call?.init).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      keepalive: true,
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
    });
    expect(document.cookie).toBe('');
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('waits for a prerendered page to be shown before it counts the visit', () => {
    render(<>{renderSite(withApp(), 'pt-BR', undefined, undefined, false)}</>);
    Object.defineProperty(document, 'prerendering', { value: true, configurable: true });

    start(withApp(), FRAME);
    expect(fetcher).not.toHaveBeenCalled();
    document.dispatchEvent(new Event('prerenderingchange'));
    document.dispatchEvent(new Event('prerenderingchange'));
    Reflect.deleteProperty(document, 'prerendering');

    expect(sent(fetcher).map((call) => call.body)).toEqual([{ kind: 'visit' }]);
  });

  it('sends a click on a main button once for each button until the page is opened again', () => {
    render(<>{renderSite(withApp(), 'pt-BR', undefined, undefined, false)}</>);
    start(withApp(), FRAME);

    clickStat('hero000001.cta');
    clickStat('hero000001.cta');
    clickStat('nav');

    expect(sent(fetcher).map((call) => call.body)).toEqual([
      { kind: 'visit' },
      { kind: 'click', button: 'hero000001.cta' },
      { kind: 'click', button: 'nav' },
    ]);
  });

  it('does not send a click on other things or on an id it does not know', () => {
    render(<>{renderSite(withApp(), 'pt-BR', undefined, undefined, false)}</>);
    start(withApp(), FRAME);
    const forged = document.createElement('a');
    forged.setAttribute('data-stat', 'not a button');
    document.body.appendChild(forged);

    fireEvent.click(forged);
    fireEvent.click(document.body);
    fireEvent.click(document.querySelector('h1') ?? document.body);

    expect(sent(fetcher)).toHaveLength(1);
  });

  it('does not break the page when the network fails', async () => {
    fetcher.mockRejectedValue(new TypeError('offline'));
    render(<>{renderSite(withApp(), 'pt-BR', undefined, undefined, false)}</>);

    start(withApp(), FRAME);
    clickStat('nav');
    await Promise.resolve();

    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

import { TURNSTILE_API } from '@marea/schema/check-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadTurnstile,
  startCheckFrame,
  type CheckFrameHost,
  type TurnstileApi,
} from './check-frame-script.ts';

const SITE = '0189aaaa-0000-7000-8000-0000000000c1';
const ORIGIN = 'https://loja.plovatto.dev';
const settings = {
  siteKey: 'site-key',
  siteId: SITE,
  origin: ORIGIN,
  theme: 'dark',
  language: 'pt-br',
};

type Options = Parameters<TurnstileApi['render']>[1];

function fakeApi() {
  const options: { current?: Options } = {};
  const api: TurnstileApi = {
    render: vi.fn((_container: HTMLElement, given: Options) => {
      options.current = given;
      return 'widget-1';
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api, options };
}

let container: HTMLElement;
let parent: Window;
const post = vi.fn();

function framedHost(api: TurnstileApi): CheckFrameHost {
  return { self: window, parent, loadApi: () => Promise.resolve(api) };
}

const send = (data: unknown, origin = ORIGIN, source: MessageEventSource | null = parent) => {
  window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
};

beforeEach(() => {
  document.body.replaceChildren();
  container = document.createElement('main');
  const outer = document.createElement('iframe');
  document.body.appendChild(container);
  document.body.appendChild(outer);
  if (!outer.contentWindow) throw new Error('the test frame has no window');
  parent = outer.contentWindow;
  post.mockReset();
  Object.defineProperty(parent, 'postMessage', { value: post, configurable: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('visitor check frame script', () => {
  it('renders the widget bound to the site and the visitor-check action', async () => {
    const { api, options } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));

    expect(api.render).toHaveBeenCalledWith(container, expect.any(Object));
    expect(options.current).toMatchObject({
      sitekey: 'site-key',
      action: 'visitor-check',
      cData: SITE,
      theme: 'dark',
      language: 'pt-br',
      size: 'flexible',
      appearance: 'interaction-only',
      'refresh-expired': 'never',
    });
  });

  it('hands the token to the page that framed it and to no other origin', async () => {
    const { api, options } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));
    options.current?.callback('token-1');

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      { type: 'marea.check', token: 'token-1', siteId: SITE },
      ORIGIN,
    );
  });

  it('tells the page the token expired and asks for a new one', async () => {
    const { api, options } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));
    options.current?.['expired-callback']();

    expect(post).toHaveBeenCalledWith({ type: 'marea.check.reset' }, ORIGIN);
    expect(api.reset).toHaveBeenCalledWith('widget-1');
  });

  it('reports widget errors and timeouts with the closed codes', async () => {
    const { api, options } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));
    options.current?.['error-callback']();
    options.current?.['timeout-callback']();

    expect(post).toHaveBeenNthCalledWith(1, { type: 'marea.check.error', code: 'failed' }, ORIGIN);
    expect(post).toHaveBeenNthCalledWith(2, { type: 'marea.check.error', code: 'timeout' }, ORIGIN);
  });

  it('reports a script that did not load and stops', async () => {
    const stop = await startCheckFrame(container, settings, {
      self: window,
      parent,
      loadApi: () => Promise.reject(new Error('blocked')),
    });

    expect(post).toHaveBeenCalledWith({ type: 'marea.check.error', code: 'script' }, ORIGIN);
    expect(stop).not.toThrow();
  });

  it('tries to load the script again when the page asks after a failure', async () => {
    const { api, options } = fakeApi();
    const loadApi = vi
      .fn<CheckFrameHost['loadApi']>()
      .mockRejectedValueOnce(new Error('blocked'))
      .mockResolvedValue(api);
    const stop = await startCheckFrame(container, settings, { self: window, parent, loadApi });
    send({ type: 'marea.check.refresh' });
    await vi.waitFor(() => {
      expect(api.render).toHaveBeenCalledTimes(1);
    });
    options.current?.callback('token-1');

    expect(loadApi).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenLastCalledWith(
      { type: 'marea.check', token: 'token-1', siteId: SITE },
      ORIGIN,
    );
    stop();

    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });

  it('posts nothing when it is not framed', async () => {
    const { api, options } = fakeApi();
    await startCheckFrame(container, settings, {
      self: window,
      parent: window,
      loadApi: () => Promise.resolve(api),
    });
    const own = vi.spyOn(window, 'postMessage');
    options.current?.callback('token-1');
    options.current?.['expired-callback']();

    expect(own).not.toHaveBeenCalled();
  });

  it('renews the widget only when the framing page asks', async () => {
    const { api } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));
    send({ type: 'marea.check.refresh' });

    expect(api.reset).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another origin', { type: 'marea.check.refresh' }, 'https://evil.test', 'parent'],
    ['another sender', { type: 'marea.check.refresh' }, ORIGIN, 'self'],
    ['no sender', { type: 'marea.check.refresh' }, ORIGIN, 'none'],
    ['another command', { type: 'marea.check.reset' }, ORIGIN, 'parent'],
    ['extra fields', { type: 'marea.check.refresh', x: 1 }, ORIGIN, 'parent'],
    ['text', 'marea.check.refresh', ORIGIN, 'parent'],
    ['null', null, ORIGIN, 'parent'],
  ])('ignores a refresh from %s', async (_label, data, origin, sender) => {
    const { api } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));
    const source = { parent, self: window, none: null }[sender] as MessageEventSource | null;
    send(data, origin, source);

    expect(api.reset).not.toHaveBeenCalled();
  });

  it('stops listening and removes the widget when stopped', async () => {
    const { api } = fakeApi();
    const stop = await startCheckFrame(container, settings, framedHost(api));
    stop();
    send({ type: 'marea.check.refresh' });

    expect(api.remove).toHaveBeenCalledWith('widget-1');
    expect(api.reset).not.toHaveBeenCalled();
  });

  it('keeps answering one widget however many refresh messages arrive', async () => {
    const { api } = fakeApi();
    await startCheckFrame(container, settings, framedHost(api));
    for (let index = 0; index < 50; index += 1) send({ type: 'marea.check.refresh' });

    expect(api.render).toHaveBeenCalledTimes(1);
  });
});

describe('Turnstile loader', () => {
  it('adds the Cloudflare script and resolves with the api it defines', async () => {
    const api = fakeApi().api;
    const loading = loadTurnstile(document);
    const script = document.head.querySelector<HTMLScriptElement>('script');

    expect(script?.src).toBe(TURNSTILE_API);
    Reflect.set(window, 'turnstile', api);
    script?.dispatchEvent(new Event('load'));

    expect(await loading).toBe(api);
    Reflect.deleteProperty(window, 'turnstile');
    script?.remove();
  });

  it('rejects when the script is blocked or defines nothing', async () => {
    const blocked = loadTurnstile(document);
    document.head.querySelector('script')?.dispatchEvent(new Event('error'));
    await expect(blocked).rejects.toThrow('blocked');
    document.head.querySelector('script')?.remove();

    const empty = loadTurnstile(document);
    document.head.querySelector('script')?.dispatchEvent(new Event('load'));
    await expect(empty).rejects.toThrow('missing');
    document.head.querySelector('script')?.remove();
  });
});

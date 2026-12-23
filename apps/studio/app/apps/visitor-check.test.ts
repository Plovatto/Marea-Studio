import { frameOfPage, mountVisitorCheck, type VisitorCheck } from '@marea/blocks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const HTTP = 'http';
const SITE = '0189aaaa-0000-7000-8000-0000000000c1';
const STUDIO = 'https://marea-studio.plovatto.dev';
const FRAME = `${STUDIO}/verificar/${SITE}`;

let container: HTMLElement;
let check: VisitorCheck;
const changed = vi.fn();

function iframeOf() {
  const found = container.querySelector('iframe');
  if (!found) throw new Error('no frame on the page');
  return found;
}

const send = (data: unknown, origin = STUDIO, source: MessageEventSource | null = null) => {
  const from = source ?? iframeOf().contentWindow;
  window.dispatchEvent(new MessageEvent('message', { data, origin, source: from }));
};

const token = (value = 'token-1', siteId = SITE) => ({ type: 'marea.check', token: value, siteId });

beforeEach(() => {
  document.body.replaceChildren();
  container = document.createElement('div');
  document.body.appendChild(container);
  changed.mockReset();
  check = mountVisitorCheck({ container, frame: FRAME, lang: 'pt-BR', onChange: changed });
});

afterEach(() => {
  check.destroy();
});

describe('visitor check frame on the page', () => {
  it('adds one sandboxed, lazy, titled frame that knows the page origin', () => {
    const iframe = iframeOf();
    const src = new URL(iframe.src);

    expect(container.querySelectorAll('iframe')).toHaveLength(1);
    expect(src.origin + src.pathname).toBe(FRAME);
    expect(src.searchParams.get('origin')).toBe(window.location.origin);
    expect(src.searchParams.get('lang')).toBe('pt-BR');
    expect(src.searchParams.get('theme')).toBe('auto');
    expect(iframe.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
    expect(iframe.getAttribute('loading')).toBe('lazy');
    expect(iframe.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
    expect(iframe.title).toBe('Verificação de segurança');
  });

  it('takes the token of the frame it created', () => {
    expect(check.getToken()).toBeUndefined();
    send(token());

    expect(check.getToken()).toBe('token-1');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('keeps only the latest token', () => {
    send(token('token-1'));
    send(token('token-2'));

    expect(check.getToken()).toBe('token-2');
  });

  it.each([
    ['another origin', token(), 'https://evil.test'],
    ['the page itself', token(), window.location.origin],
    ['the studio with another port', token(), `${STUDIO}:8443`],
  ])('ignores a token from %s', (_label, data, origin) => {
    send(data, origin);

    expect(check.getToken()).toBeUndefined();
    expect(changed).not.toHaveBeenCalled();
  });

  it('ignores a token that does not come from its frame window', () => {
    send(token(), STUDIO, window);

    expect(check.getToken()).toBeUndefined();
  });

  it.each([
    ['text', 'token-1'],
    ['null', null],
    ['a token for another site', token('token-1', 'other-site')],
    ['an empty token', token('')],
    ['an oversized token', token('t'.repeat(2049))],
    ['an unknown type', { type: 'marea.check.other' }],
    ['an extra field', { ...token(), extra: true }],
    ['an unknown error code', { type: 'marea.check.error', code: '110200' }],
  ])('ignores %s', (_label, data) => {
    send(data);

    expect(check.getToken()).toBeUndefined();
    expect(check.getError()).toBeUndefined();
    expect(changed).not.toHaveBeenCalled();
  });

  it('forgets the token when the frame says it expired', () => {
    send(token());
    send({ type: 'marea.check.reset' });

    expect(check.getToken()).toBeUndefined();
  });

  it('keeps the error code until a new token arrives', () => {
    send(token());
    send({ type: 'marea.check.error', code: 'timeout' });

    expect(check.getToken()).toBeUndefined();
    expect(check.getError()).toBe('timeout');
    send(token('token-2'));
    expect(check.getError()).toBeUndefined();
    expect(check.getToken()).toBe('token-2');
  });

  it('asks the frame for a fresh token only at the studio origin', () => {
    const post = vi.fn();
    Object.defineProperty(iframeOf().contentWindow, 'postMessage', {
      value: post,
      configurable: true,
    });
    send(token());
    check.reset();

    expect(check.getToken()).toBeUndefined();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith({ type: 'marea.check.refresh' }, STUDIO);
  });

  it('removes the frame and stops listening when destroyed', () => {
    const iframe = iframeOf();
    check.destroy();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: token(),
        origin: STUDIO,
        source: iframe.contentWindow,
      }),
    );

    expect(container.querySelector('iframe')).toBeNull();
    expect(check.getToken()).toBeUndefined();
  });

  it('replaces the previous frame when mounted again on the same container', () => {
    const first = check;
    const second = mountVisitorCheck({ container, frame: FRAME, lang: 'en' });
    send(token('token-2'));

    expect(container.querySelectorAll('iframe')).toHaveLength(1);
    expect(first.getToken()).toBeUndefined();
    expect(second.getToken()).toBe('token-2');
    expect(iframeOf().title).toBe('Security check');
    check = second;
  });

  it.each([
    `${HTTP}://marea-studio.plovatto.dev/verificar/abc`,
    'https://marea-studio.plovatto.dev/verificar',
    'https://marea-studio.plovatto.dev/verificar/a b',
    'https://marea-studio.plovatto.dev/other/abc',
    'https://marea-studio.plovatto.dev/verificar/abc/more',
    'ftp://localhost/verificar/abc',
    'not a url',
  ])('refuses the frame address %s', (frame) => {
    expect(() => mountVisitorCheck({ container, frame, lang: 'en' })).toThrow(
      'invalid visitor check frame',
    );
  });

  it('accepts a local studio over http only on localhost', () => {
    const local = mountVisitorCheck({
      container: document.createElement('div'),
      frame: `${HTTP}://localhost:5173/verificar/${SITE}`,
      lang: 'en',
    });
    local.destroy();

    expect(local.getToken()).toBeUndefined();
  });
});

describe('frame address in the page', () => {
  const page = (content: string) => {
    const doc = document.implementation.createHTMLDocument('page');
    const meta = doc.createElement('meta');
    meta.name = 'marea-check';
    meta.content = content;
    doc.head.appendChild(meta);
    return doc;
  };

  it('reads a valid address and nothing else', () => {
    expect(frameOfPage(page(FRAME))).toBe(FRAME);
    expect(frameOfPage(page('https://evil.test/x'))).toBeUndefined();
    expect(frameOfPage(page(''))).toBeUndefined();
    expect(frameOfPage(document.implementation.createHTMLDocument('empty'))).toBeUndefined();
  });
});

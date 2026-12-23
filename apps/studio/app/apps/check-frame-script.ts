import { CHECK_ACTION, CHECK_MESSAGE } from '@marea/schema/check-protocol';
import type { CheckError, CheckMessage } from '@marea/schema';

export const TURNSTILE_API =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface WidgetOptions {
  sitekey: string;
  action: string;
  cData: string;
  theme: string;
  size: 'flexible';
  appearance: 'interaction-only';
  language: string;
  retry: 'auto';
  'refresh-expired': 'never';
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
  'timeout-callback': () => void;
}

export interface TurnstileApi {
  render: (container: HTMLElement, options: WidgetOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

interface CheckFrameSettings {
  siteKey: string;
  siteId: string;
  origin: string;
  theme: string;
  language: string;
}

export interface CheckFrameHost {
  self: Window;
  parent: Window;
  loadApi: () => Promise<TurnstileApi>;
}

const isRefresh = (data: unknown) =>
  typeof data === 'object' &&
  data !== null &&
  Reflect.ownKeys(data).length === 1 &&
  Reflect.get(data, 'type') === CHECK_MESSAGE.refresh;

export function loadTurnstile(document: Document): Promise<TurnstileApi> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_API;
    script.async = true;
    script.addEventListener('load', () => {
      const api: unknown = Reflect.get(document.defaultView ?? {}, 'turnstile');
      if (api) resolve(api as TurnstileApi);
      else {
        script.remove();
        reject(new Error('turnstile missing'));
      }
    });
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error('turnstile blocked'));
    });
    document.head.appendChild(script);
  });
}

export async function startCheckFrame(
  container: HTMLElement,
  settings: CheckFrameSettings,
  host: CheckFrameHost,
): Promise<() => void> {
  const { self, parent } = host;
  const post = (message: CheckMessage) => {
    if (parent !== self) parent.postMessage(message, settings.origin);
  };
  const fail = (code: CheckError) => {
    post({ type: CHECK_MESSAGE.error, code });
  };
  let loaded: { api: TurnstileApi; widget: string } | undefined;
  let starting = false;
  const begin = async () => {
    if (starting) return;
    starting = true;
    const api = await host.loadApi().catch(() => undefined);
    starting = false;
    if (!api) {
      fail('script');
      return;
    }
    const widget = api.render(container, {
      sitekey: settings.siteKey,
      action: CHECK_ACTION,
      cData: settings.siteId,
      theme: settings.theme,
      size: 'flexible',
      appearance: 'interaction-only',
      language: settings.language,
      retry: 'auto',
      'refresh-expired': 'never',
      callback: (token) => {
        post({ type: CHECK_MESSAGE.token, token, siteId: settings.siteId });
      },
      'expired-callback': () => {
        post({ type: CHECK_MESSAGE.reset });
        again();
      },
      'error-callback': () => {
        fail('failed');
      },
      'timeout-callback': () => {
        fail('timeout');
      },
    });
    loaded = { api, widget };
  };
  const again = () => {
    if (loaded) loaded.api.reset(loaded.widget);
    else void begin();
  };
  await begin();
  const listen = (event: MessageEvent) => {
    if (event.source === parent && event.origin === settings.origin && isRefresh(event.data)) {
      again();
    }
  };
  self.addEventListener('message', listen);
  return () => {
    self.removeEventListener('message', listen);
    if (loaded) loaded.api.remove(loaded.widget);
  };
}

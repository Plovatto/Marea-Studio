import {
  checkFrameUrl,
  checkMessageSchema,
  checkSiteIdSchema,
  CHECK_MESSAGE,
  CHECK_META,
  type CheckError,
  type CheckTheme,
  type Language,
} from '@marea/schema';
import { translate } from './labels.ts';

const FRAME_WIDTH = 300;
const FRAME_HEIGHT = 65;
const REFRESH = { type: CHECK_MESSAGE.refresh };

export interface VisitorCheckOptions {
  container: HTMLElement;
  frame: string;
  lang: Language;
  theme?: CheckTheme;
  onChange?: () => void;
}

export interface VisitorCheck {
  getToken: () => string | undefined;
  getError: () => CheckError | undefined;
  reset: () => void;
  destroy: () => void;
}

const mounted = new WeakMap<HTMLElement, VisitorCheck>();

const isSecure = (url: URL) =>
  url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost');

function frameTarget(frame: string) {
  const url = URL.canParse(frame) ? new URL(frame) : undefined;
  if (!url || !isSecure(url)) return undefined;
  const [, segment, siteId, ...rest] = url.pathname.split('/');
  const site = checkSiteIdSchema.safeParse(siteId);
  if (segment !== 'verificar' || rest.length > 0 || !site.success) return undefined;
  return { origin: url.origin, siteId: site.data };
}

export function frameOfPage(document: Document): string | undefined {
  const content = document.querySelector(`meta[name="${CHECK_META}"]`)?.getAttribute('content');
  return content && frameTarget(content) ? content : undefined;
}

function createFrame(options: VisitorCheckOptions, parentOrigin: string) {
  const { container, frame, lang, theme = 'auto' } = options;
  const iframe = container.ownerDocument.createElement('iframe');
  iframe.src = checkFrameUrl(frame, { origin: parentOrigin, lang, theme });
  iframe.title = translate(lang, 'check.title');
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  iframe.setAttribute('loading', 'lazy');
  iframe.width = String(FRAME_WIDTH);
  iframe.height = String(FRAME_HEIGHT);
  iframe.style.setProperty('border', '0');
  iframe.style.setProperty('max-width', '100%');
  iframe.style.setProperty('display', 'block');
  return iframe;
}

export function mountVisitorCheck(options: VisitorCheckOptions): VisitorCheck {
  const { container, frame, onChange } = options;
  const target = frameTarget(frame);
  const view = container.ownerDocument.defaultView;
  if (!target || !view) throw new Error('invalid visitor check frame');
  mounted.get(container)?.destroy();
  const iframe = createFrame(options, view.location.origin);
  let token: string | undefined;
  let error: CheckError | undefined;

  const receive = (event: MessageEvent) => {
    if (event.origin !== target.origin || event.source !== iframe.contentWindow) return;
    const parsed = checkMessageSchema.safeParse(event.data);
    if (!parsed.success) return;
    const message = parsed.data;
    if (message.type === 'marea.check' && message.siteId !== target.siteId) return;
    token = message.type === 'marea.check' ? message.token : undefined;
    error = message.type === 'marea.check.error' ? message.code : undefined;
    onChange?.();
  };

  const check: VisitorCheck = {
    getToken: () => token,
    getError: () => error,
    reset: () => {
      token = undefined;
      error = undefined;
      iframe.contentWindow?.postMessage(REFRESH, target.origin);
      onChange?.();
    },
    destroy: () => {
      view.removeEventListener('message', receive);
      iframe.remove();
      mounted.delete(container);
    },
  };

  view.addEventListener('message', receive);
  container.replaceChildren(iframe);
  mounted.set(container, check);
  return check;
}

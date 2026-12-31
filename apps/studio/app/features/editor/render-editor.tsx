import { MareLoader, type MareEngine } from '@marea/blocks';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, expect, vi, type MockInstance } from 'vitest';
import { defaultSite } from '../../sites/default-site.ts';
import type { EditorProps } from './editor.tsx';
import { Editor } from './index.ts';
import { preloadEditorPanels } from './lazy-panels.tsx';

const PRELOAD_TIMEOUT_MS = 60_000;

beforeAll(preloadEditorPanels, PRELOAD_TIMEOUT_MS);

export const site = defaultSite('Loja', 'pt-BR');

const watched = new Set<(shown: boolean) => void>();

class FakeObserver {
  constructor(private readonly report: (entries: { isIntersecting: boolean }[]) => void) {}

  observe() {
    watched.add(this.show);
  }

  disconnect() {
    watched.delete(this.show);
  }

  private readonly show = (isIntersecting: boolean) => {
    this.report([{ isIntersecting }]);
  };
}

class FakeResizeObserver {
  observe() {
    return undefined;
  }

  disconnect() {
    return undefined;
  }
}

class FakePointerEvent extends MouseEvent {
  readonly pointerId: number;
  readonly isPrimary: boolean;
  readonly pointerType: string;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.isPrimary = init.isPrimary ?? true;
    this.pointerType = init.pointerType ?? 'mouse';
  }
}

const captured = new Set<number>();

Object.assign(globalThis, {
  IntersectionObserver: FakeObserver,
  ResizeObserver: FakeResizeObserver,
  PointerEvent: FakePointerEvent,
});
export const lightSystem = (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});

Object.assign(window, { PointerEvent: FakePointerEvent, matchMedia: lightSystem });
Object.assign(Element.prototype, {
  scrollIntoView: () => undefined,
  setPointerCapture: (id: number) => captured.add(id),
  releasePointerCapture: (id: number) => captured.delete(id),
});

export const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
  x: left,
  y: top,
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  toJSON: () => ({}),
});

export function mockRects(rectOf: (element: Element) => DOMRect) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
}

export function mockEditorPage(rectOf: (element: Element) => DOMRect) {
  let errors: MockInstance;

  beforeEach(() => {
    errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockRects(rectOf);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    expect(errors).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
}

export const revealAll = () => {
  for (const show of watched) show(true);
};

export const hideAll = () => {
  for (const show of watched) show(false);
};

export function found<T extends Element>(element: T | null | undefined): T {
  if (!element) throw new Error('element not found');
  return element;
}

const defaults: EditorProps = {
  locale: 'pt-BR',
  name: 'Loja',
  site,
  rev: 1,
  send: () => Promise.resolve({ type: 'saved', rev: 2 }),
  address: 'loja.plovatto.dev',
  publication: 'never',
  aiUsage: { used: 18, quota: 30 },
  aiKeyConnected: false,
  siteId: 'site-1',
  assist: () => Promise.resolve({ type: 'refused', error: 'error.unexpected' }),
  publish: () => Promise.resolve({ type: 'published' }),
  uiTheme: null,
  unpublish: () => Promise.resolve({ type: 'unpublished' }),
  deleteSite: () => Promise.resolve({ type: 'deleted' }),
  onDeleted: () => undefined,
  upload: () => Promise.resolve({ type: 'refused', error: 'error.unexpected' }),
  imageRoot: '/editar/site-1/imagens/',
  imageOrigin: '',
};

export const props = (overrides: Partial<EditorProps> = {}): EditorProps => ({
  ...defaults,
  ...overrides,
});

type MareOptions = Parameters<MareEngine['start']>[1];

export interface MareRun {
  host: HTMLElement;
  options: MareOptions;
  updates: MareOptions[];
  durations: number[];
  playing: boolean;
  destroyed: boolean;
}

export const mare = {
  runs: [] as MareRun[],
  supported: true,
  failing: false,
  breaking: false,
  held: [] as (() => void)[],
  holding: false,
  reset() {
    this.runs = [];
    this.supported = true;
    this.failing = false;
    this.breaking = false;
    this.held = [];
    this.holding = false;
  },
  release() {
    for (const resume of this.held.splice(0)) resume();
  },
};

const fakeEngine: MareEngine = {
  start(host, options) {
    if (mare.breaking) throw new Error('no drawing');
    const run: MareRun = {
      host,
      options,
      updates: [],
      durations: [],
      playing: options.autoplay !== false,
      destroyed: false,
    };
    mare.runs.push(run);
    return {
      supported: mare.supported,
      set: (next, transition) => {
        run.updates.push(next);
        run.durations.push(transition.duration);
      },
      play: () => (run.playing = true),
      pause: () => (run.playing = false),
      destroy: () => {
        run.destroyed = true;
      },
    };
  },
  brandColors: (accent) => [accent, '#112233', '#445566', '#778899', '#AABBCC'],
};

function loadFakeMare() {
  if (mare.failing) return Promise.reject(new Error('offline'));
  if (!mare.holding) return Promise.resolve(fakeEngine);
  return new Promise<MareEngine>((resolve) => {
    mare.held.push(() => {
      resolve(fakeEngine);
    });
  });
}

export function open(props: Partial<EditorProps> = {}) {
  render(
    <MareLoader value={loadFakeMare}>
      <Editor {...defaults} {...props} />
    </MareLoader>,
  );
  return userEvent.setup();
}

export async function openWithConflict() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  open({ locale: 'en', send: () => Promise.resolve({ type: 'conflict' }) });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.click(screen.getAllByRole('button', { name: 'Hide' })[0] ?? document.body);
  await act(() => vi.advanceTimersByTimeAsync(5000));
  return user;
}

export function expectConflictNotice() {
  expect(screen.getByRole('alert').textContent).toContain('saved in another tab');
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  vi.useRealTimers();
}

export async function expectTurnOnUndone(
  user: ReturnType<typeof userEvent.setup>,
  toggle: () => HTMLElement,
  section: () => unknown,
) {
  await user.click(toggle());
  await user.click(screen.getByRole('button', { name: 'Desfazer' }));
  expect(toggle().getAttribute('aria-checked')).toBe('false');
  expect(section()).toBeNull();
}

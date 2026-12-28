import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loadLocaleMessages = vi.hoisted(() => vi.fn<(locale: string) => Promise<void>>());

vi.mock('virtual:marea-messages', () => ({
  BUNDLED: false,
  LOCALES: ['pt-BR', 'en', 'ja', 'ko', 'es', 'de', 'nl'],
  loadLocaleMessages,
}));

const { documentLocale, isMessagesLoaded, loadMessages, loadPageMessages } =
  await import('./load-messages.ts');

describe('loadMessages', () => {
  beforeEach(() => {
    loadLocaleMessages.mockReset();
    loadLocaleMessages.mockResolvedValue(undefined);
  });

  it('loads each language once, however often it is asked', async () => {
    await loadMessages(['ja', 'ja']);
    await loadMessages(['ja']);
    expect(loadLocaleMessages.mock.calls).toEqual([['ja']]);
  });

  it('loads only the languages asked for', async () => {
    await loadMessages(['pt-BR']);
    expect(loadLocaleMessages.mock.calls).toEqual([['pt-BR']]);
  });

  it('asks again after a failed load', async () => {
    loadLocaleMessages.mockRejectedValueOnce(new Error('offline'));
    await expect(loadMessages(['en'])).rejects.toThrow('offline');
    await loadMessages(['en']);
    expect(loadLocaleMessages).toHaveBeenCalledTimes(2);
  });
});

describe('isMessagesLoaded', () => {
  it('is false until the language has arrived and true after', async () => {
    let finish: () => void = () => undefined;
    loadLocaleMessages.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const loading = loadMessages(['ko']);
    expect(isMessagesLoaded('ko')).toBe(false);
    finish();
    await loading;
    expect(isMessagesLoaded('ko')).toBe(true);
  });

  it('stays false when the load fails', async () => {
    loadLocaleMessages.mockRejectedValue(new Error('offline'));
    await expect(loadMessages(['es'])).rejects.toThrow('offline');
    expect(isMessagesLoaded('es')).toBe(false);
  });
});

describe('loadPageMessages', () => {
  const reload = vi.fn();

  beforeEach(() => {
    reload.mockReset();
    loadLocaleMessages.mockReset();
    sessionStorage.clear();
    vi.stubGlobal('location', { reload });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries once before giving up', async () => {
    loadLocaleMessages.mockRejectedValueOnce(new Error('offline'));
    loadLocaleMessages.mockResolvedValue(undefined);
    expect(await loadPageMessages('de')).toBe(true);
    expect(loadLocaleMessages).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
  });

  it('clears the reload guard once a load succeeds', async () => {
    sessionStorage.setItem('marea.messages-reload', '1');
    loadLocaleMessages.mockResolvedValue(undefined);
    expect(await loadPageMessages('ko')).toBe(true);
    expect(sessionStorage.getItem('marea.messages-reload')).toBeNull();
  });

  it('does not reload when the guard cannot be stored', async () => {
    loadLocaleMessages.mockRejectedValue(new Error('offline'));
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
      removeItem: () => {
        throw new Error('blocked');
      },
    });
    expect(await loadPageMessages('es')).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads the page once when both attempts fail, never twice in a row', async () => {
    loadLocaleMessages.mockRejectedValue(new Error('offline'));
    expect(await loadPageMessages('nl')).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(await loadPageMessages('nl')).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('documentLocale', () => {
  it('reads the language of the page', () => {
    document.documentElement.lang = 'ja';
    expect(documentLocale()).toBe('ja');
  });

  it('falls back to English for a language the studio does not have', () => {
    document.documentElement.lang = 'xx';
    expect(documentLocale()).toBe('en');
  });
});

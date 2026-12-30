import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSiteLocaleMessages, providedSiteLocales } from './site-messages-kit.ts';

vi.mock('virtual:marea-site-messages', async () => ({
  loadSiteLocaleMessages: (await import('./site-messages-kit.ts')).loadSiteLocaleMessages,
}));
vi.mock('@marea/i18n', async (original) =>
  (await import('./site-messages-kit.ts')).withUnprovidedSiteMessages(await original()),
);

const { loadPageMessages } = await import('./load-messages.ts');
const { areSiteMessagesLoaded, loadPageSiteMessages, loadSiteMessages, subscribeSiteMessages } =
  await import('./site-messages.ts');
const { useSiteMessagesBeforeMount, useSiteMessagesStatus } =
  await import('./use-site-messages-status.ts');

const holdLoad = () => {
  let finish: () => void = () => undefined;
  let fail: () => void = () => undefined;
  loadSiteLocaleMessages.mockReturnValue(
    new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = () => {
        reject(new Error('offline'));
      };
    }),
  );
  return { finish, fail };
};

beforeEach(() => {
  providedSiteLocales.clear();
  loadSiteLocaleMessages.mockReset();
  loadSiteLocaleMessages.mockResolvedValue(undefined);
});

describe('loadSiteMessages', () => {
  it('loads only the languages asked for, each once', async () => {
    await loadSiteMessages(['ja', 'ja']);
    await loadSiteMessages(['ja']);

    expect(loadSiteLocaleMessages.mock.calls).toEqual([['ja']]);
    expect(areSiteMessagesLoaded(['ja'])).toBe(true);
    expect(areSiteMessagesLoaded(['ja', 'ko'])).toBe(false);
  });

  it('shares one request between callers that ask while it is in flight', async () => {
    const { finish } = holdLoad();
    const first = loadSiteMessages(['es']);
    const second = loadSiteMessages(['es']);
    finish();
    await Promise.all([first, second]);

    expect(loadSiteLocaleMessages).toHaveBeenCalledTimes(1);
  });

  it('tells subscribers when a language arrives and stops after they leave', async () => {
    const heard = vi.fn();
    const leave = subscribeSiteMessages(heard);
    await loadSiteMessages(['de']);
    leave();
    await loadSiteMessages(['nl']);

    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('asks again after a failed load and leaves the language unprovided', async () => {
    loadSiteLocaleMessages.mockRejectedValueOnce(new Error('offline'));

    await expect(loadSiteMessages(['pl'])).rejects.toThrow('offline');
    expect(areSiteMessagesLoaded(['pl'])).toBe(false);

    await loadSiteMessages(['pl']);
    expect(loadSiteLocaleMessages).toHaveBeenCalledTimes(2);
    expect(areSiteMessagesLoaded(['pl'])).toBe(true);
  });
});

describe('loadPageSiteMessages', () => {
  const reload = vi.fn();

  beforeEach(() => {
    reload.mockReset();
    sessionStorage.clear();
    vi.stubGlobal('location', { reload });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries once, then reloads the page and reports the failure', async () => {
    loadSiteLocaleMessages.mockRejectedValue(new Error('offline'));

    expect(await loadPageSiteMessages(['tr'])).toBe('reloading');
    expect(loadSiteLocaleMessages).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('gives up without reloading again after the page already reloaded for it', async () => {
    loadSiteLocaleMessages.mockRejectedValue(new Error('offline'));

    expect(await loadPageSiteMessages(['tr'])).toBe('reloading');
    expect(await loadPageSiteMessages(['tr'])).toBe('failed');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('keeps its reload guard apart from the interface texts so a failing site chunk cannot loop', async () => {
    loadSiteLocaleMessages.mockRejectedValue(new Error('offline'));

    expect(await loadPageSiteMessages(['tr'])).toBe('reloading');
    expect(await loadPageMessages('tr')).toBe(true);
    expect(await loadPageSiteMessages(['tr'])).toBe('failed');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('recovers on the retry without reloading', async () => {
    loadSiteLocaleMessages.mockRejectedValueOnce(new Error('offline'));

    expect(await loadPageSiteMessages(['zh-Hans'])).toBe('ready');
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('useSiteMessagesStatus', () => {
  it('goes from loading to ready when the language arrives, so the caller renders again', async () => {
    const { finish } = holdLoad();
    const { result } = renderHook(() => useSiteMessagesStatus('it'));

    expect(result.current).toBe('loading');
    await act(async () => {
      finish();
      await loadSiteMessages(['it']);
    });

    expect(result.current).toBe('ready');
  });

  it('is ready at once when the language was already provided', () => {
    providedSiteLocales.add('fr');
    const { result } = renderHook(() => useSiteMessagesStatus('fr'));

    expect(result.current).toBe('ready');
    expect(loadSiteLocaleMessages).not.toHaveBeenCalled();
  });

  it('reports a failed load and recovers when the language is asked for again', async () => {
    const { fail } = holdLoad();
    const { result, rerender } = renderHook(({ locale }) => useSiteMessagesStatus(locale), {
      initialProps: { locale: 'ko' as 'ko' | 'ja' },
    });
    await act(async () => {
      fail();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(result.current).toBe('failed');
    });

    loadSiteLocaleMessages.mockResolvedValue(undefined);
    rerender({ locale: 'ja' });
    await waitFor(() => {
      expect(result.current).toBe('ready');
    });
  });
});

describe('useSiteMessagesBeforeMount', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('waits for the site language and the owner language, then lets the page mount', async () => {
    const { result } = renderHook(() => useSiteMessagesBeforeMount('ja', 'pt-BR'));

    expect(result.current).toBe('loading');
    await waitFor(() => {
      expect(result.current).toBe('ready');
    });
    expect(
      loadSiteLocaleMessages.mock.calls
        .map(([locale]) => locale)
        .sort((a, b) => a.localeCompare(b)),
    ).toEqual(['ja', 'pt-BR']);
  });

  it('reports a failure, not a mount, when the languages cannot be loaded after the reload', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    sessionStorage.setItem('marea.site-messages-reload', '1');
    loadSiteLocaleMessages.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useSiteMessagesBeforeMount('en', 'en'));

    await waitFor(() => {
      expect(result.current).toBe('failed');
    });
    expect(areSiteMessagesLoaded(['en'])).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('stays loading while the page is reloading', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    sessionStorage.clear();
    loadSiteLocaleMessages.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useSiteMessagesBeforeMount('en', 'en'));

    await waitFor(() => {
      expect(reload).toHaveBeenCalledOnce();
    });
    expect(result.current).toBe('loading');
  });
});

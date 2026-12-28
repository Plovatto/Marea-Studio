import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadLocaleMessages = vi.hoisted(() => vi.fn<(locale: string) => Promise<void>>());

vi.mock('virtual:marea-messages', () => ({
  LOCALES: ['pt-BR', 'en', 'ja'],
  loadLocaleMessages,
}));

const { documentLocale, loadMessages } = await import('./load-messages.ts');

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

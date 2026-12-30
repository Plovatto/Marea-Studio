import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { defaultSite } from '../../sites/default-site.ts';
import { createSection } from '../../lib/sections.ts';
import { addSection } from './shared/index.ts';
import { StatusAlerts } from './publish/index.ts';
import { createEditorStore } from './shared/index.ts';

const loadLocaleMessages = vi.hoisted(() => vi.fn<(locale: string) => Promise<void>>());

vi.mock('virtual:marea-messages', () => ({
  BUNDLED: false,
  LOCALES: ['pt-BR', 'en'],
  loadLocaleMessages,
}));

const { loadMessages } = await import('../../i18n/load-messages.ts');
const { siteMessagesReady, useSiteMessages } = await import('./use-site-messages.ts');

const englishSite = defaultSite('Shop', 'en');
const languages = { main: englishSite.i18n.main, enabled: englishSite.i18n.enabled };

const insertSection = (store: ReturnType<typeof createEditorStore>) =>
  store
    .getState()
    .change((current) =>
      addSection(current, createSection('faq', 'faq0000001', current.i18n.main), null),
    );

describe('site messages gate', () => {
  it('refuses an insert until the site language has loaded', async () => {
    let finish: () => void = () => undefined;
    loadLocaleMessages.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const store = createEditorStore(englishSite, siteMessagesReady);
    const sections = store.getState().site.sections.length;
    renderHook(() => useSiteMessages(languages));

    expect(insertSection(store)).toBe(false);
    expect(store.getState().site.sections).toHaveLength(sections);

    await act(async () => {
      finish();
      await loadMessages(['en']);
    });

    expect(insertSection(store)).toBe(true);
    expect(store.getState().site.sections).toHaveLength(sections + 1);
  });

  it('keeps refusing after a failed load of the main language and flags it', async () => {
    const portugueseSite = defaultSite('Loja', 'pt-BR');
    loadLocaleMessages.mockReset();
    loadLocaleMessages.mockRejectedValue(new Error('offline'));
    const store = createEditorStore(portugueseSite, siteMessagesReady);
    const { result } = renderHook(() =>
      useSiteMessages({ main: portugueseSite.i18n.main, enabled: portugueseSite.i18n.enabled }),
    );

    await waitFor(() => {
      expect(result.current.failed).toBe(true);
    });
    expect(insertSection(store)).toBe(false);
  });

  it('accepts edits when only a secondary language fails to load', async () => {
    const portugueseSite = defaultSite('Loja', 'pt-BR');
    loadLocaleMessages.mockReset();
    loadLocaleMessages.mockImplementation((locale) =>
      locale === 'pt-BR' ? Promise.resolve() : Promise.reject(new Error('offline')),
    );
    const store = createEditorStore(portugueseSite, siteMessagesReady);
    const { result } = renderHook(() =>
      useSiteMessages({ main: 'pt-BR', enabled: ['pt-BR', 'ko'] }),
    );

    await waitFor(() => {
      expect(siteMessagesReady(portugueseSite)).toBe(true);
    });
    expect(loadLocaleMessages).toHaveBeenCalledWith('ko');
    expect(result.current.failed).toBe(false);
    expect(insertSection(store)).toBe(true);
  });

  it('shows the failure with a button that reloads the page', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    render(<StatusAlerts locale="en" status="saved" full={false} languageFailed />);

    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

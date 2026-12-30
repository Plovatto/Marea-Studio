import { siteSchema } from '@marea/schema';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import example from '../../../../../../packages/schema/examples/basic-site.json';

const SLOW = { timeout: 15_000 };

const withDeck = siteSchema.parse(example);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.doUnmock('../../../../../../packages/blocks/src/card-deck.tsx');
});

async function freshPage(lang: 'en' | 'pt-BR') {
  vi.resetModules();
  const loads = vi.fn(() => {
    throw new Error('offline');
  });
  vi.doMock('../../../../../../packages/blocks/src/card-deck.tsx', loads);
  const { provideAllSiteMessages } = await import('@marea/i18n/site');
  provideAllSiteMessages();
  const { renderSite } = await import('@marea/blocks');
  return { page: renderSite(withDeck, lang), loads };
}

describe('a part of the page that fails to load', () => {
  it('says so in the language of the page and offers a retry that tries again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { page, loads } = await freshPage('en');

    render(page);

    const alert = await screen.findByRole('alert', {}, SLOW);
    expect(alert.textContent).toContain('This part of the page could not be loaded.');
    const calls = loads.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(loads.mock.calls.length).toBeGreaterThan(calls);
    });
    expect(await screen.findByRole('alert', {}, SLOW)).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
    });
  });

  it('uses the language of the page, not the language of the editor', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { page } = await freshPage('pt-BR');

    render(page);

    expect((await screen.findByRole('alert', {}, SLOW)).textContent).toContain(
      'Não foi possível carregar',
    );
  });
});

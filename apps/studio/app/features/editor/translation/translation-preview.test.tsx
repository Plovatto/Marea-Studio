import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSiteLocaleMessages, providedSiteLocales } from '../../../i18n/site-messages-kit.ts';
import { baseSite } from './translation-fixture.ts';

vi.mock('virtual:marea-site-messages', async () => ({
  loadSiteLocaleMessages: (await import('../../../i18n/site-messages-kit.ts'))
    .loadSiteLocaleMessages,
}));
vi.mock('@marea/i18n', async (original) =>
  (await import('../../../i18n/site-messages-kit.ts')).withUnprovidedSiteMessages(await original()),
);

const { TranslationPreview } = await import('./translation-preview.tsx');

const open = () =>
  render(
    <TranslationPreview
      locale="pt-BR"
      site={baseSite}
      language="en"
      width={800}
      onBack={vi.fn()}
    />,
  );

const previewed = () => screen.getByTestId('translation-preview');

describe('translation preview site texts', () => {
  afterEach(cleanup);

  beforeEach(() => {
    providedSiteLocales.clear();
    loadSiteLocaleMessages.mockReset();
  });

  it('loads the previewed language on demand and draws the page once it arrives', async () => {
    let finish: () => void = () => undefined;
    loadSiteLocaleMessages.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    open();

    expect(loadSiteLocaleMessages.mock.calls).toEqual([['en']]);
    expect(previewed().querySelector('.mb-site')).toBeNull();

    await act(async () => {
      finish();
      await Promise.resolve();
    });

    expect(previewed().querySelector('.mb-site')).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('draws the page without a load when the language is already there', () => {
    providedSiteLocales.add('en');
    open();

    expect(loadSiteLocaleMessages).not.toHaveBeenCalled();
    expect(previewed().querySelector('.mb-site')).not.toBeNull();
  });

  it('falls back to drawing the page and warns when the language cannot be loaded', async () => {
    loadSiteLocaleMessages.mockRejectedValue(new Error('offline'));
    open();

    expect((await screen.findByRole('alert')).textContent).not.toBe('');
    expect(previewed().querySelector('.mb-site')).not.toBeNull();
  });
});

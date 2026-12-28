import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { found, open } from './render-editor.tsx';

const hold = vi.hoisted(() => {
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    promise,
    release: () => {
      release();
    },
  };
});

vi.mock('virtual:marea-messages', () => ({
  BUNDLED: false,
  LOCALES: ['pt-BR', 'en'],
  loadLocaleMessages: () => hold.promise,
}));

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');

afterEach(cleanup);

describe('editor with a site language that has not loaded', () => {
  it('refuses changes until the main language arrives', async () => {
    const user = open();

    await user.selectOptions(screen.getByLabelText('Adicionar seção'), 'faq');
    expect(rows()).toHaveLength(6);

    hold.release();
    await hold.promise;
    await user.selectOptions(screen.getByLabelText('Adicionar seção'), 'faq');
    await waitFor(() => {
      expect(rows()).toHaveLength(7);
    });
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SiteMessagesStatus } from '../i18n/use-site-messages-status.ts';

const status = vi.hoisted((): { current: SiteMessagesStatus } => ({ current: 'loading' }));

vi.mock('../auth/guard.server.ts', () => ({ guarded: () => undefined }));
vi.mock('../sites/draft.server.ts', () => ({ loadEditor: () => undefined }));
vi.mock('../features/editor/index.ts', () => ({
  Editor: () => <p>editor canvas</p>,
  sendAssist: vi.fn(),
  sendDelete: vi.fn(),
  sendDraft: vi.fn(),
  sendImage: vi.fn(),
  sendPublish: vi.fn(),
  sendUnpublish: vi.fn(),
  uploadWith: vi.fn(),
}));
vi.mock('../i18n/use-site-messages-status.ts', () => ({
  useSiteMessagesBeforeMount: () => status.current,
}));

const { default: EditSite } = await import('./editor.tsx');

const loaderData = {
  id: 'site-1',
  name: 'Loja',
  site: { i18n: { main: 'ja' } },
  rev: 1,
  address: null,
  publication: null,
  aiUsage: null,
  aiKeyConnected: false,
} as unknown as Parameters<typeof EditSite>[0]['loaderData'];

const open = (current: SiteMessagesStatus) => {
  status.current = current;
  const router = createMemoryRouter(
    [{ path: '/', element: <EditSite {...({ loaderData } as Parameters<typeof EditSite>[0])} /> }],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
};

describe('editor route site texts gate', () => {
  afterEach(cleanup);

  it('shows the loading status and no canvas while the site texts are on their way', () => {
    open('loading');

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.queryByText('editor canvas')).toBeNull();
  });

  it('opens the editor once the site texts are ready', () => {
    open('ready');

    expect(screen.getByText('editor canvas')).toBeTruthy();
  });

  it('shows the error and a way back instead of an editor full of raw keys when they fail', () => {
    open('failed');

    expect(screen.getByRole('alert').textContent).not.toBe('');
    expect(screen.getByRole('link').getAttribute('href')).toBe('/');
    expect(screen.queryByText('editor canvas')).toBeNull();
  });
});

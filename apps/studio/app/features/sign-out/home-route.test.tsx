import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { createRoutesStub, Outlet, useLoaderData } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Home from '../../routes/home.tsx';

vi.mock('../../ai/key.server.ts', () => ({ showKeyInvite: vi.fn() }));
vi.mock('../../auth/guard.server.ts', () => ({ guarded: vi.fn() }));
vi.mock('../../auth/next.server.ts', () => ({ forgetNext: vi.fn(), readNext: vi.fn() }));
vi.mock('../../admin/panel.server.ts', () => ({ panelsOf: vi.fn() }));
vi.mock('../../sites/sites.server.ts', () => ({ createFromForm: vi.fn(), sitesOf: vi.fn() }));

type HomeProps = ComponentProps<typeof Home>;

const homeData: HomeProps['loaderData'] = {
  email: 'me@example.com',
  sites: [],
  panels: [],
  keyInvite: false,
};

const matches: HomeProps['matches'] = [
  {
    id: 'root',
    params: {},
    pathname: '/',
    loaderData: { locale: 'pt-BR', theme: null },
    handle: undefined,
  },
  { id: 'routes/home', params: {}, pathname: '/', loaderData: homeData, handle: undefined },
];

function HomeRoute() {
  const loaderData = useLoaderData<HomeProps['loaderData']>();
  return <Home loaderData={loaderData} params={{}} matches={matches} />;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('home', () => {
  it('signs out of every device through the form that translates its error', async () => {
    const fetcher = vi.fn(() =>
      Promise.resolve(new Response('{"error":"request.forbidden"}', { status: 403 })),
    );
    vi.stubGlobal('fetch', fetcher);
    const Stub = createRoutesStub([
      {
        id: 'root',
        path: '/',
        loader: () => ({ locale: 'pt-BR', theme: null }),
        Component: Outlet,
        children: [{ index: true, loader: () => homeData, Component: HomeRoute }],
      },
    ]);
    render(<Stub />);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Sair de todos os dispositivos' }),
    );

    expect((await screen.findByRole('alert')).textContent).toBe('Este pedido não foi permitido.');
  });
});

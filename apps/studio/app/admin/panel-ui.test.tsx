import { cleanup, render, screen } from '@testing-library/react';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AdminErrorBoundary } from './panel-ui.tsx';

afterEach(cleanup);

const OFF = new Response(null, { status: 404 });

function show(path: string, fail: () => never) {
  const Stub = createRoutesStub([
    {
      path: '/admin/:siteId/*',
      loader: fail,
      Component: () => null,
      ErrorBoundary: AdminErrorBoundary,
    },
  ]);
  render(<Stub initialEntries={[path]} />);
}

const refuse = () => {
  throw OFF;
};

const crash = () => {
  throw new Error('boom');
};

describe('admin error screen', () => {
  it('answers a missing module with a translated page and a link to the panel', async () => {
    show('/admin/s1/ajustes', refuse);

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to the panel' }).getAttribute('href')).toBe(
      '/admin/s1',
    );
    expect(screen.getByRole('link', { name: 'Back to my sites' }).getAttribute('href')).toBe('/');
  });

  it('does not link the panel home to itself', async () => {
    show('/admin/s1', refuse);

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Go to the panel' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to my sites' })).toBeTruthy();
  });

  it('renders a generic translated error instead of rethrowing an unexpected failure', async () => {
    show('/admin/s1/assinantes', crash);

    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
    expect(screen.getByText('This page could not be opened. Try again in a moment.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Go to the panel' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to my sites' })).toBeTruthy();
  });
});

import { addressOf } from '@marea/schema';
import { act, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { CreateSiteForm } from './create-site-form.tsx';

const Stub = createRoutesStub([
  { path: '/', Component: () => <CreateSiteForm state={undefined} /> },
]);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('create site form', () => {
  it('keeps the address typed before hydration', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(<Stub />);
    const address = container.querySelector<HTMLInputElement>('input[name="slug"]');
    if (!address) throw new Error('missing address input');
    address.value = 'My-Site';

    const root = await act(async () => {
      const hydrated = hydrateRoot(container, <Stub />);
      await Promise.resolve();
      return hydrated;
    });

    expect(address.value).toBe('my-site');
    expect(screen.getByText(addressOf('my-site'))).toBeTruthy();
    act(() => {
      root.unmount();
    });
  });
});

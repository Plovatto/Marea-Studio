import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deferred } from '../src/deferred.tsx';

const Greeting = ({ name }: Readonly<{ name: string }>) => <p>Hello {name}</p>;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('deferred part', () => {
  it('renders nothing until the part is loaded, then the part with its props', async () => {
    const part = deferred(() => Promise.resolve(Greeting));

    expect(renderToStaticMarkup(<part.Part name="Ana" />)).toBe('');
    await part.preload();
    expect(renderToStaticMarkup(<part.Part name="Ana" />)).toBe('<p>Hello Ana</p>');
  });

  it('loads the part once however many times it is asked', async () => {
    const load = vi.fn(() => Promise.resolve(Greeting));
    const part = deferred(load);

    await Promise.all([part.preload(), part.preload()]);
    await part.preload();
    renderToStaticMarkup(<part.Part name="Ana" />);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shows no part and keeps the page when the load fails', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const part = deferred<{ name: string }>(() => Promise.reject(new Error('offline')));

    await expect(part.preload()).resolves.toBeUndefined();

    expect(renderToStaticMarkup(<part.Part name="Ana" />)).toBe('');
    expect(report).toHaveBeenCalledTimes(1);
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deferred } from '../src/deferred.tsx';

interface GreetingProps {
  lang: 'en' | 'de';
  name: string;
}

const Greeting = ({ name }: Readonly<GreetingProps>) => <p>Hello {name}</p>;

const props: GreetingProps = { lang: 'en', name: 'Ana' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('deferred part', () => {
  it('renders nothing until the part is loaded, then the part with its props', async () => {
    const part = deferred(() => Promise.resolve(Greeting));

    expect(renderToStaticMarkup(<part.Part {...props} />)).toBe('');
    await part.preload();
    expect(renderToStaticMarkup(<part.Part {...props} />)).toBe('<p>Hello Ana</p>');
  });

  it('loads the part once however many times it is asked', async () => {
    const load = vi.fn(() => Promise.resolve(Greeting));
    const part = deferred(load);

    await Promise.all([part.preload(), part.preload()]);
    await part.preload();
    renderToStaticMarkup(<part.Part {...props} />);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('tries once more when the first load fails and keeps the part when the second works', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const load = vi
      .fn<() => Promise<typeof Greeting>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Greeting);
    const part = deferred(load);

    await part.preload();

    expect(load).toHaveBeenCalledTimes(2);
    expect(renderToStaticMarkup(<part.Part {...props} />)).toBe('<p>Hello Ana</p>');
    expect(report).not.toHaveBeenCalled();
  });

  it('says in the language of the page that the part could not be loaded, and offers a retry', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const load = vi.fn<() => Promise<typeof Greeting>>(() => Promise.reject(new Error('offline')));
    const part = deferred(load);

    await expect(part.preload()).resolves.toBeUndefined();
    const english = renderToStaticMarkup(<part.Part {...props} />);
    const german = renderToStaticMarkup(<part.Part {...props} lang="de" />);

    expect(english).toContain('role="alert"');
    expect(english).toContain('This part of the page could not be loaded.');
    expect(english).toContain('>Try again</button>');
    expect(german).toContain('Dieser Teil der Seite konnte nicht geladen werden.');
    expect(german).toContain('>Erneut versuchen</button>');
    expect(load).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledTimes(1);
  });
});

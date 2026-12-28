import { translateError, type Locale } from '@marea/i18n';
import { act, cleanup, render, screen } from '@testing-library/react';
import { Component, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { lazyPanel } from './lazy-panel.tsx';

interface SampleProps {
  locale: Locale;
  title: string;
}

function Sample({ title }: Readonly<SampleProps>) {
  return <h2>{title}</h2>;
}

function Broken(): ReactNode {
  throw new Error('panel bug');
}

class Catcher extends Component<{ children: ReactNode }, { caught: string | null }> {
  override state = { caught: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { caught: error.message };
  }

  override render() {
    return this.state.caught === null ? this.props.children : <p>caught: {this.state.caught}</p>;
  }
}

function deferred<Value>() {
  let resolve: (value: Value) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<Value>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

let errors: MockInstance;

beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('lazy editor panel', () => {
  it('shows a busy placeholder while the chunk loads, then the panel', async () => {
    const chunk = deferred<typeof Sample>();
    const { Panel } = lazyPanel(() => chunk.promise);

    await act(() => {
      render(<Panel locale="en" title="Appearance" />);
      return Promise.resolve();
    });

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('heading')).toBeNull();

    await act(async () => {
      chunk.resolve(Sample);
      await chunk.promise;
    });

    expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('loads the chunk once and renders at once when it was preloaded', async () => {
    const load = vi.fn(() => Promise.resolve(Sample));
    const { Panel, preload } = lazyPanel(load);
    await preload();

    render(<Panel locale="en" title="Seen" />);
    render(<Panel locale="en" title="Again" />);

    expect(screen.getByRole('heading', { name: 'Seen' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Again' })).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shows the translated error when the chunk fails and retries on the next open', async () => {
    const attempts = [deferred<typeof Sample>(), deferred<typeof Sample>()];
    let call = 0;
    const { Panel } = lazyPanel(
      () => attempts[call++]?.promise ?? Promise.reject(new Error('none')),
    );

    let first: ReturnType<typeof render> | undefined;
    await act(() => {
      first = render(<Panel locale="pt-BR" title="Apps" />);
      return Promise.resolve();
    });
    await act(async () => {
      attempts[0]?.reject(new Error('offline'));
      await attempts[0]?.promise.catch(() => undefined);
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(translateError('pt-BR', 'error.unexpected'));
    expect(alert.textContent).not.toBe('');
    expect(errors).toHaveBeenCalled();

    first?.unmount();
    await act(() => {
      render(<Panel locale="pt-BR" title="Apps" />);
      return Promise.resolve();
    });
    await act(async () => {
      attempts[1]?.resolve(Sample);
      await attempts[1]?.promise;
    });

    expect(await screen.findByRole('heading', { name: 'Apps' })).toBeTruthy();
    expect(call).toBe(2);
  });

  it('does not hide a bug of the panel itself behind the load error', async () => {
    const { Panel, preload } = lazyPanel<SampleProps>(() => Promise.resolve(Broken));
    await preload();

    render(
      <Catcher>
        <Panel locale="en" title="Broken" />
      </Catcher>,
    );

    expect(screen.getByText('caught: panel bug')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

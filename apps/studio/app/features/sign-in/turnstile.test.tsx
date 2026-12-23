import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Turnstile } from './turnstile.tsx';

const scripts = () => document.querySelectorAll<HTMLScriptElement>('script[src*="turnstile"]');
const api = () => ({ render: vi.fn(() => 'widget-1'), remove: vi.fn() });

afterEach(() => {
  cleanup();
  delete window.turnstile;
  for (const script of scripts()) script.remove();
});

describe('turnstile', () => {
  it('loads the script once, only after mounting, and renders when it arrives', () => {
    render(
      <>
        <Turnstile siteKey="site" />
        <Turnstile siteKey="site" />
      </>,
    );
    expect(scripts()).toHaveLength(1);
    expect(scripts()[0]?.src).toContain('render=explicit');
    window.turnstile = api();
    scripts()[0]?.dispatchEvent(new Event('load'));
    expect(window.turnstile.render).toHaveBeenCalledTimes(2);
    expect(window.turnstile.render).toHaveBeenCalledWith(expect.any(HTMLDivElement), {
      sitekey: 'site',
      action: 'sign-in',
    });
  });

  it('renders at once when the script is already there and removes the widget on unmount', () => {
    window.turnstile = api();
    const view = render(<Turnstile siteKey="site" />);
    expect(window.turnstile.render).toHaveBeenCalledTimes(1);
    expect(scripts()).toHaveLength(0);
    view.unmount();
    expect(window.turnstile.remove).toHaveBeenCalledWith('widget-1');
  });
});

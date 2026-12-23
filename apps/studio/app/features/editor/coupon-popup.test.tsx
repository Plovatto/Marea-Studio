import { renderSite } from '@marea/blocks';
import type { CouponConfig, Site } from '@marea/schema';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { site } from './render-editor.tsx';

const KEY_PREFIX = 'marea.overlay.v1.coupon.';

const offer = (patch: Partial<CouponConfig> = {}): CouponConfig => ({
  percent: 10,
  code: 'WELCOME10',
  trigger: 'delay',
  ...patch,
});

const couponSite = (
  patch: Partial<CouponConfig> = {},
  extra: Partial<Site['apps']> = {},
): Site => ({
  ...site,
  apps: { ...extra, coupon: { enabled: true, config: offer(patch) } },
});

const withNotice = {
  cookie_notice: { enabled: true, config: { position: 'bar', privacyUrl: '' } },
} as const;

const page = (target: Site, preview = false, lang: Site['i18n']['main'] = 'pt-BR') =>
  render(<>{renderSite(target, lang, undefined, undefined, preview)}</>);

const dialog = () => screen.queryByRole('dialog', { name: /de desconto/ });
const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const storedKeys = () =>
  Object.keys(localStorage).filter((key) => key.startsWith('marea.overlay.v1.coupon'));

function define(target: object, name: string, value: unknown) {
  Object.defineProperty(target, name, { configurable: true, writable: true, value });
}

const pointer = (fine: boolean) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: fine && query.includes('hover: hover'),
    media: query,
  }));
};

const leave = (init: MouseEventInit) => {
  act(() => {
    document.documentElement.dispatchEvent(new MouseEvent('mouseleave', init));
  });
};

const scrollTo = (y: number) => {
  define(window, 'scrollY', y);
  act(() => {
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(20);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  pointer(true);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'hidden');
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(document.documentElement, 'scrollHeight');
  define(window, 'scrollY', 0);
  define(window, 'innerHeight', 768);
});

describe('coupon pop-up with the delay trigger', () => {
  it('shows after 5 seconds, not a moment before', () => {
    page(couponSite());
    advance(4999);

    expect(dialog()).toBeNull();

    advance(1);

    expect(dialog()).not.toBeNull();
    expect(screen.getByText('WELCOME10')).toBeTruthy();
    expect(screen.getByText('Mostre este código ao pagar.')).toBeTruthy();
  });

  it('says the discount in the page language, with the percent formatted for it', () => {
    page(couponSite({ percent: 20 }), false, 'en');
    advance(5000);

    expect(screen.getByRole('dialog', { name: '20% off, just for you' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
  });

  it('is remembered when shown: a new visit does not show it, a changed coupon does', () => {
    const first = page(couponSite());
    advance(5000);

    expect(dialog()).not.toBeNull();
    expect(storedKeys()).toHaveLength(1);
    first.unmount();
    page(couponSite());
    advance(10000);

    expect(dialog()).toBeNull();
    cleanup();
    page(couponSite({ code: 'NEWCODE' }));
    advance(5000);

    expect(dialog()).not.toBeNull();
    expect(storedKeys()).toHaveLength(2);
  });

  it.each([
    [
      'percent',
      { percent: 15 as const },
      () => {
        advance(5000);
      },
    ],
    [
      'code',
      { code: 'OTHER' },
      () => {
        advance(5000);
      },
    ],
    [
      'trigger',
      { trigger: 'exit' as const },
      () => {
        leave({ clientY: 0 });
      },
    ],
  ])('shows again when the %s changes', (_name, patch, trigger) => {
    page(couponSite());
    advance(5000);
    cleanup();
    page(couponSite(patch));
    trigger();

    expect(dialog()).not.toBeNull();
    expect(storedKeys()).toHaveLength(2);
  });

  it('does not start while the page is gone: no timer is left behind', () => {
    const first = page(couponSite());
    first.unmount();

    expect(vi.getTimerCount()).toBe(0);
    advance(10000);

    expect(dialog()).toBeNull();
    expect(storedKeys()).toHaveLength(0);
  });

  it('waits for a hidden tab to come back before it shows and counts as seen', () => {
    define(document, 'hidden', true);
    page(couponSite());
    advance(6000);

    expect(dialog()).toBeNull();
    expect(storedKeys()).toHaveLength(0);

    define(document, 'hidden', false);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(dialog()).not.toBeNull();
    expect(storedKeys()).toHaveLength(1);
  });

  it('still shows, and never throws, when the storage is blocked', () => {
    for (const method of ['getItem', 'setItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError');
      });
    }
    page(couponSite());
    advance(5000);

    expect(dialog()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(dialog()).toBeNull();
  });
});

describe('coupon pop-up with the exit trigger', () => {
  it('shows when the mouse leaves through the top, and only then', () => {
    page(couponSite({ trigger: 'exit' }));
    advance(20000);

    expect(dialog()).toBeNull();
    leave({ clientY: 300 });
    leave({ clientY: 0, relatedTarget: document.body });

    expect(dialog()).toBeNull();

    leave({ clientY: 0 });

    expect(dialog()).not.toBeNull();
  });

  it('falls back to 5 seconds on a screen without a mouse', () => {
    pointer(false);
    page(couponSite({ trigger: 'exit' }));
    leave({ clientY: 0 });

    expect(dialog()).toBeNull();

    advance(5000);

    expect(dialog()).not.toBeNull();
  });

  it('falls back to 5 seconds when the browser cannot tell the pointer', () => {
    vi.stubGlobal('matchMedia', undefined);
    page(couponSite({ trigger: 'exit' }));
    advance(5000);

    expect(dialog()).not.toBeNull();
  });
});

describe('coupon pop-up with the scroll trigger', () => {
  beforeEach(() => {
    define(window, 'innerHeight', 1000);
    define(document.documentElement, 'scrollHeight', 3000);
  });

  it('shows when the visitor passes halfway of the scrollable length', () => {
    page(couponSite({ trigger: 'scroll' }));
    scrollTo(900);

    expect(dialog()).toBeNull();

    scrollTo(1000);

    expect(dialog()).not.toBeNull();
  });

  it('handles a burst of scroll events in one frame with one check', () => {
    page(couponSite({ trigger: 'scroll' }));
    const frame = vi.spyOn(window, 'requestAnimationFrame');
    define(window, 'scrollY', 1500);
    act(() => {
      for (let step = 0; step < 100; step += 1) window.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(20);
    });

    expect(frame).toHaveBeenCalledTimes(1);
    expect(dialog()).not.toBeNull();
  });

  it('does not show on the delay alone', () => {
    page(couponSite({ trigger: 'scroll' }));
    advance(30000);

    expect(dialog()).toBeNull();
  });

  it('falls back to 5 seconds when the page does not scroll', () => {
    define(document.documentElement, 'scrollHeight', 1000);
    page(couponSite({ trigger: 'scroll' }));
    advance(5000);

    expect(dialog()).not.toBeNull();
  });

  it('stops listening once the page is gone', () => {
    const view = page(couponSite({ trigger: 'scroll' }));
    view.unmount();
    scrollTo(2000);

    expect(dialog()).toBeNull();
    expect(storedKeys()).toHaveLength(0);
  });
});

describe('coupon pop-up as a dialog', () => {
  const shown = () => {
    render(<button type="button">Antes</button>);
    const before = screen.getByRole('button', { name: 'Antes' });
    before.focus();
    page(couponSite());
    advance(5000);
    return before;
  };

  it('moves focus into the dialog, closes with Esc and gives focus back', () => {
    const before = shown();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copiar código' }));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it('closes with its close button and stays closed for the visit', () => {
    shown();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(dialog()).toBeNull();
    advance(30000);

    expect(dialog()).toBeNull();
  });

  it('is a plain dialog: not modal, labelled by its title', () => {
    shown();
    const box = screen.getByRole('dialog');

    expect(box.getAttribute('aria-modal')).toBeNull();
    expect(box.getAttribute('aria-labelledby')).not.toBeNull();
  });
});

describe('copy code', () => {
  const copy = () => screen.getByRole('button', { name: 'Copiar código' });
  const status = () => screen.getByRole('status');

  it('copies the code and says so in a polite live region', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    define(navigator, 'clipboard', { writeText });
    page(couponSite());
    advance(5000);

    expect(status().textContent).toBe('');

    await act(async () => {
      fireEvent.click(copy());
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(writeText).toHaveBeenCalledWith('WELCOME10');
    expect(status().textContent).toBe('Código WELCOME10 copiado.');
  });

  it.each([
    [
      'the clipboard refuses',
      () => {
        define(navigator, 'clipboard', { writeText: vi.fn().mockRejectedValue(new Error('no')) });
      },
    ],
    ['there is no clipboard', () => undefined],
  ])('selects the code and asks to copy it by hand when %s', async (_name, prepare) => {
    prepare();
    page(couponSite());
    advance(5000);
    await act(async () => {
      fireEvent.click(copy());
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(status().textContent).toBe('Não foi possível copiar. Selecione o código e copie.');
    expect(window.getSelection()?.toString()).toBe('WELCOME10');
  });
});

describe('coupon pop-up next to the cookie notice', () => {
  const notice = () => screen.queryByRole('region', { name: 'Aviso de privacidade' });

  it('never shows over the notice: its trigger starts only after the notice is closed', () => {
    page(couponSite({}, withNotice));
    advance(60000);

    expect(notice()).not.toBeNull();
    expect(dialog()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));

    expect(notice()).toBeNull();
    expect(dialog()).toBeNull();
    advance(4999);

    expect(dialog()).toBeNull();

    advance(1);

    expect(dialog()).not.toBeNull();
    expect(storedKeys()).toHaveLength(1);
  });

  it('is not marked as seen while the notice is still showing', () => {
    page(couponSite({}, withNotice));
    advance(60000);

    expect(storedKeys()).toHaveLength(0);
  });
});

describe('coupon pop-up in a preview', () => {
  it('is drawn at once, with the notice, and its buttons do nothing', () => {
    localStorage.setItem(`${KEY_PREFIX}old`, '1');
    page(couponSite({}, withNotice), true);

    expect(dialog()).not.toBeNull();
    expect(screen.getByRole('region', { name: 'Aviso de privacidade' })).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Fechar' }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Copiar código' }).disabled).toBe(
      true,
    );
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(dialog()).not.toBeNull();
    expect(storedKeys()).toEqual([`${KEY_PREFIX}old`]);
  });

  it('is drawn even when the visitor choice is stored', () => {
    page(couponSite());
    advance(5000);
    cleanup();
    page(couponSite(), true);

    expect(dialog()).not.toBeNull();
  });
});

describe('coupon pop-up that is not drawn', () => {
  it.each([
    ['without a code yet', couponSite({ code: '' })],
    ['with a code that slipped past the schema', couponSite({ code: '<b>x</b>' })],
    [
      'with the app off',
      { ...couponSite(), apps: { coupon: { enabled: false, config: offer() } } },
    ],
  ])('%s', (_name, target) => {
    page(target, true);
    advance(10000);

    expect(dialog()).toBeNull();
    expect(document.querySelector('.mb-coupon')).toBeNull();
  });
});

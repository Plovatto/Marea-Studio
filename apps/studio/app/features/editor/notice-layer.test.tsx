import { OverlayHost, renderSite, type OverlayEntry } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { site } from './render-editor.tsx';

const KEY = 'marea.overlay.v1.cookie_notice';

const noticeSite = (extra: Partial<Site['apps']> = {}): Site => ({
  ...site,
  apps: {
    ...extra,
    cookie_notice: { enabled: true, config: { position: 'bar', privacyUrl: '' } },
  },
});

const page = (target: Site, preview = false) =>
  render(<>{renderSite(target, 'pt-BR', undefined, undefined, preview)}</>);

const region = () => screen.queryByRole('region', { name: 'Aviso de privacidade' });
const accept = () => screen.getByRole('button', { name: 'Entendi' });

const showAndAccept = async (user: ReturnType<typeof userEvent.setup>) => {
  const first = page(noticeSite());

  expect(region()).not.toBeNull();
  await user.click(accept());

  expect(region()).toBeNull();
  return first;
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('cookie notice on a published page', () => {
  it('shows the notice, keeps the choice after Got it and does not come back on a new visit', async () => {
    const user = userEvent.setup();
    const first = await showAndAccept(user);

    expect(localStorage.getItem(KEY)).toBe('1');
    first.unmount();
    page(noticeSite());

    expect(region()).toBeNull();
  });

  it('comes back when the stored choice is gone', () => {
    localStorage.setItem(KEY, '1');
    const first = page(noticeSite());

    expect(region()).toBeNull();
    first.unmount();
    localStorage.clear();
    page(noticeSite());

    expect(region()).not.toBeNull();
  });

  it('keeps the same choice on the other language of the page, which shares the storage', async () => {
    const user = userEvent.setup();
    const first = page(noticeSite());
    await user.click(accept());
    first.unmount();
    render(<>{renderSite(noticeSite(), 'en')}</>);

    expect(screen.queryByRole('region', { name: 'Privacy notice' })).toBeNull();
  });

  it('works with the storage blocked: shows, closes for this visit and never throws', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const first = await showAndAccept(user);

    first.unmount();
    page(noticeSite());

    expect(region()).not.toBeNull();
  });

  it('is a region, not a dialog: it takes no focus and Esc does not close it', async () => {
    const user = userEvent.setup();
    page(noticeSite());

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(document.body);
    await user.keyboard('{Escape}');

    expect(region()).not.toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('closes with the Enter key on its button', async () => {
    const user = userEvent.setup();
    page(noticeSite());
    accept().focus();
    await user.keyboard('{Enter}');

    expect(region()).toBeNull();
  });

  it('sits below the WhatsApp button in the same dock', () => {
    page(
      noticeSite({
        whatsapp: {
          enabled: true,
          config: { phone: '5511912345678', label: 'Oi', message: '', position: 'right' },
        },
      }),
    );
    const dock = document.querySelector('.mb-dock');

    expect(dock?.children).toHaveLength(2);
    expect(dock?.children[0]?.className).toBe('mb-whatsapp');
    expect(dock?.children[1]?.className).toBe('mb-overlays');
  });
});

describe('cookie notice in a preview', () => {
  it('shows even when a visitor choice is stored, and never writes one', async () => {
    const user = userEvent.setup();
    localStorage.setItem(KEY, '1');
    page(noticeSite(), true);

    expect(region()).not.toBeNull();
    await user.click(accept());

    expect(region()).not.toBeNull();
    expect(localStorage.getItem(KEY)).toBe('1');
    expect(accept().hasAttribute('disabled')).toBe(true);
  });
});

const note: OverlayEntry = {
  id: 'note',
  dialog: false,
  render: (close) => (
    <section aria-label="Aviso">
      <button type="button" onClick={close}>
        Fechar aviso
      </button>
    </section>
  ),
};

const offer: OverlayEntry = {
  id: 'offer',
  dialog: true,
  render: (close) => (
    <div role="dialog" aria-label="Oferta">
      <button type="button" onClick={close}>
        Fechar oferta
      </button>
    </div>
  ),
};

function Harness({ entries }: Readonly<{ entries: readonly OverlayEntry[] }>) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setShown(true);
        }}
      >
        Abrir
      </button>
      <OverlayHost entries={shown ? entries : []} preview={false} />
    </>
  );
}

describe('overlay layer', () => {
  it('shows one at a time, in the given order, and each is remembered on its own', async () => {
    const user = userEvent.setup();
    render(<OverlayHost entries={[note, offer]} preview={false} />);

    expect(screen.getByRole('region', { name: 'Aviso' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Fechar aviso' }));

    expect(screen.queryByRole('region', { name: 'Aviso' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Oferta' })).toBeTruthy();
    expect(localStorage.getItem('marea.overlay.v1.note')).toBe('1');
    expect(localStorage.getItem('marea.overlay.v1.offer')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Fechar oferta' }));

    expect(document.querySelector('.mb-overlays')?.children).toHaveLength(0);
    expect(localStorage.getItem('marea.overlay.v1.offer')).toBe('1');
  });

  it('skips what was already closed on an earlier visit', () => {
    localStorage.setItem('marea.overlay.v1.note', '1');
    render(<OverlayHost entries={[note, offer]} preview={false} />);

    expect(screen.queryByRole('region', { name: 'Aviso' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Oferta' })).toBeTruthy();
  });

  it('moves focus into a dialog, closes it with Esc and gives focus back', async () => {
    const user = userEvent.setup();
    render(<Harness entries={[offer]} />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await user.click(opener);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fechar oferta' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(localStorage.getItem('marea.overlay.v1.offer')).toBe('1');
  });

  it('does not listen for Esc while only a non-dialog is showing', () => {
    render(<OverlayHost entries={[note]} preview={false} />);
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.getByRole('region', { name: 'Aviso' })).toBeTruthy();
  });

  it('does nothing when there is nothing to show', () => {
    render(<OverlayHost entries={[]} preview={false} />);

    expect(document.querySelector('.mb-overlays')?.children).toHaveLength(0);
  });
});

describe('overlay layer contract for later overlays', () => {
  const coupon = (version: string): OverlayEntry => ({
    id: 'coupon',
    dialog: true,
    oncePerVisitor: true,
    version,
    render: (close) => (
      <div role="dialog" aria-label="Cupom">
        <button type="button" disabled>
          Copiar
        </button>
        <button type="button" onClick={close}>
          Fechar cupom
        </button>
      </div>
    ),
  });

  it('remembers a once-per-visitor entry when it is shown, not when it is closed', () => {
    const first = render(<OverlayHost entries={[coupon('ab12')]} preview={false} />);

    expect(screen.getByRole('dialog', { name: 'Cupom' })).toBeTruthy();
    expect(localStorage.getItem('marea.overlay.v1.coupon.ab12')).toBe('1');
    first.unmount();
    render(<OverlayHost entries={[coupon('ab12')]} preview={false} />);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps showing it for the whole visit after it was remembered', () => {
    const view = render(<OverlayHost entries={[coupon('ab12')]} preview={false} />);
    view.rerender(<OverlayHost entries={[coupon('ab12')]} preview={false} />);

    expect(screen.getByRole('dialog', { name: 'Cupom' })).toBeTruthy();
  });

  it('shows again when the version changes, as a new coupon code would', () => {
    localStorage.setItem('marea.overlay.v1.coupon.ab12', '1');
    render(<OverlayHost entries={[coupon('cd34')]} preview={false} />);

    expect(screen.getByRole('dialog', { name: 'Cupom' })).toBeTruthy();
    expect(localStorage.getItem('marea.overlay.v1.coupon.cd34')).toBe('1');
  });

  it('does not remember a once-per-visitor entry in a preview', () => {
    localStorage.setItem('marea.overlay.v1.coupon.ab12', '1');
    render(<OverlayHost entries={[coupon('cd34')]} preview />);

    expect(screen.getByRole('dialog', { name: 'Cupom' })).toBeTruthy();
    expect(localStorage.getItem('marea.overlay.v1.coupon.cd34')).toBeNull();
  });

  it('waits while the site is inert, neither showing nor remembering the entry, and shows it after', async () => {
    const view = render(
      <div className="mb-site" inert>
        <OverlayHost entries={[coupon('ab12')]} preview={false} />
      </div>,
    );
    const site = view.container.querySelector('.mb-site');

    expect(screen.queryByRole('dialog', { name: 'Cupom' })).toBeNull();
    expect(localStorage.getItem('marea.overlay.v1.coupon.ab12')).toBeNull();
    site?.removeAttribute('inert');

    expect(await screen.findByRole('dialog', { name: 'Cupom' })).toBeTruthy();
    expect(localStorage.getItem('marea.overlay.v1.coupon.ab12')).toBe('1');
  });

  it('hides a shown entry while the site becomes inert and brings it back', async () => {
    const view = render(
      <div className="mb-site">
        <OverlayHost entries={[note]} preview={false} />
      </div>,
    );
    const site = view.container.querySelector('.mb-site');

    expect(screen.getByRole('region', { name: 'Aviso' })).toBeTruthy();
    site?.setAttribute('inert', '');
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Aviso' })).toBeNull();
    });
    site?.removeAttribute('inert');

    expect(await screen.findByRole('region', { name: 'Aviso' })).toBeTruthy();
  });

  it('focuses the first enabled control of a dialog', () => {
    render(<OverlayHost entries={[coupon('ab12')]} preview={false} />);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fechar cupom' }));
  });

  it('focuses the dialog itself when it asks for it with tabindex -1', () => {
    const own: OverlayEntry = {
      id: 'own',
      dialog: true,
      render: (close) => (
        <div role="dialog" aria-label="Própria" tabIndex={-1}>
          <button type="button" onClick={close}>
            Fechar própria
          </button>
        </div>
      ),
    };
    render(<OverlayHost entries={[own]} preview={false} />);

    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Própria' }));
  });

  it('takes no focus and ignores Esc for a dialog in a preview', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Antes</button>
        <OverlayHost entries={[offer]} preview />
      </>,
    );
    const before = screen.getByRole('button', { name: 'Antes' });
    before.focus();
    await user.keyboard('{Escape}');

    expect(document.activeElement).toBe(before);
    expect(screen.getByRole('dialog', { name: 'Oferta' })).toBeTruthy();
    expect(localStorage.getItem('marea.overlay.v1.offer')).toBeNull();
  });
});

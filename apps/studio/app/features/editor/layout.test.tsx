import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CANVAS_MIN,
  CLOSED_KEY,
  DEVICE_WIDTHS,
  LEFT_PANEL,
  RIGHT_PANEL,
  TOOL_RAIL,
  clampWidth,
  frameZoom,
  panelStyles,
  parseClosed,
  parseWidth,
} from './layout-prefs.ts';
import {
  expectConflictNotice,
  found,
  lightSystem,
  open,
  openWithConflict,
  props,
} from './render-editor.tsx';
import { Editor } from './index.ts';
import { UI_THEME_COOKIE, chosenUiTheme, parseUiTheme, uiThemeCookie } from '../../lib/ui-theme.ts';
import userEvent from '@testing-library/user-event';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  Object.assign(window, { matchMedia: lightSystem });
  vi.restoreAllMocks();
});

const left = () => screen.getByRole('separator', { name: 'Largura do painel' });
const right = () => screen.getByRole('separator', { name: 'Largura dos ajustes' });
const value = (element: HTMLElement) => element.getAttribute('aria-valuenow');
const frame = () => screen.getByTestId('frame');

async function select(user: ReturnType<typeof userEvent.setup>) {
  const list = within(found(document.querySelector('aside')));
  await user.click(list.getAllByRole('listitem')[1]?.querySelector('button') ?? document.body);
}

describe('stored values', () => {
  it('keeps widths inside each range', () => {
    expect(clampWidth(10, LEFT_PANEL)).toBe(240);
    expect(clampWidth(9000, LEFT_PANEL)).toBe(560);
    expect(clampWidth(100, RIGHT_PANEL)).toBe(280);
    expect(clampWidth(900, RIGHT_PANEL)).toBe(600);
    expect(clampWidth(300.4, LEFT_PANEL)).toBe(300);
  });

  it.each([null, '', 'abc', '99999', '-5', '3.5', '100', '601', '0x120', ' 300'])(
    'falls back for %j',
    (raw) => {
      expect(parseWidth(raw, LEFT_PANEL)).toBe(332);
      expect(parseWidth(raw, RIGHT_PANEL)).toBe(340);
    },
  );

  it('accepts a width inside the range and only the closed sets', () => {
    expect(parseWidth('560', LEFT_PANEL)).toBe(560);
    expect(parseWidth('280', RIGHT_PANEL)).toBe(280);
    expect(parseClosed('true')).toBe(true);
    expect(parseClosed('yes')).toBe(false);
    expect(parseUiTheme('dark')).toBe('dark');
    expect(parseUiTheme('system')).toBeNull();
    expect(chosenUiTheme(`a=b; ${UI_THEME_COOKIE}=light; c=d`)).toBe('light');
    expect(chosenUiTheme(`${UI_THEME_COOKIE}=neon`)).toBeNull();
    expect(chosenUiTheme(null)).toBeNull();
    expect(uiThemeCookie('dark')).toContain('Secure');
  });

  it('caps the panels so the canvas keeps the frame and a scrollbar, the left one first', () => {
    const left = { width: 332, range: LEFT_PANEL };
    const right = { width: 340, range: RIGHT_PANEL };
    const besideScrollbar = CANVAS_MIN - 15;
    expect(CANVAS_MIN).toBe(426);
    expect(frameZoom('desktop', besideScrollbar) * DEVICE_WIDTHS.desktop).toBeCloseTo(360, 5);
    expect(360 + 48).toBeLessThanOrEqual(besideScrollbar);
    expect(TOOL_RAIL + CANVAS_MIN).toBe(504);
    const both = panelStyles(left, right, { left: true, right: true });
    expect(both.left).toEqual({
      flex: '0 0 332px',
      minWidth: 240,
      maxWidth: 'max(240px, calc(100% - 784px))',
    });
    expect(both.right.maxWidth).toBe('max(280px, calc(100% - 836px))');
    expect(panelStyles(left, right, { left: false, right: true }).right.maxWidth).toBe(
      'max(280px, calc(100% - 504px))',
    );
  });

  it('keeps the frame at its nominal width and only scales it', () => {
    expect(frameZoom('desktop', 1252)).toBeCloseTo(1, 5);
    expect(frameZoom('desktop', 626)).toBeCloseTo(0.4783, 3);
    expect(frameZoom('phone', 100)).toBeCloseTo(0.3, 5);
    expect(DEVICE_WIDTHS).toEqual({ desktop: 1200, tablet: 820, phone: 390 });
  });
});

describe('left panel', () => {
  it('exposes the separator with the mockup range and default', () => {
    open();

    expect(value(left())).toBe('332');
    expect(left().getAttribute('aria-valuemin')).toBe('240');
    expect(left().getAttribute('aria-valuemax')).toBe('560');
    expect(left().tabIndex).toBe(0);
  });

  it('resizes from the keyboard and remembers the width', async () => {
    const user = open();

    left().focus();
    await user.keyboard('{ArrowRight}');
    expect(value(left())).toBe('348');
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(value(left())).toBe('284');
    await user.keyboard('{End}');
    expect(value(left())).toBe('560');
    await user.keyboard('{ArrowRight}');
    expect(value(left())).toBe('560');
    await user.keyboard('{Home}');
    expect(value(left())).toBe('240');
    expect(window.localStorage.getItem(LEFT_PANEL.key)).toBe('240');
  });

  it('reports and steps from the drawn width when the window narrows the panel', async () => {
    window.localStorage.setItem(LEFT_PANEL.key, '560');
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const width = this.tagName === 'ASIDE' ? 300 : 0;
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: 0,
        width,
        height: 0,
        toJSON: () => ({}),
      };
    });
    const user = open();

    expect(value(left())).toBe('300');
    left().focus();
    await user.keyboard('{ArrowLeft}');
    expect(value(left())).toBe('284');
    expect(window.localStorage.getItem(LEFT_PANEL.key)).toBe('284');
  });

  it('starts from the stored width and ignores a corrupted one', () => {
    window.localStorage.setItem(LEFT_PANEL.key, '400');
    open();
    expect(value(left())).toBe('400');
    cleanup();

    window.localStorage.setItem(LEFT_PANEL.key, 'wide');
    open();
    expect(value(left())).toBe('332');
  });

  it('goes back to the default with a double click', async () => {
    const user = open();

    left().focus();
    await user.keyboard('{End}');
    await user.dblClick(left());
    expect(value(left())).toBe('332');
  });

  it('drags with pointer capture, clamps and saves only when released', () => {
    open();

    fireEvent.pointerDown(left(), { clientX: 100, pointerId: 4, button: 0 });
    fireEvent.pointerMove(left(), { clientX: 150, pointerId: 4 });
    expect(value(left())).toBe('382');
    expect(window.localStorage.getItem(LEFT_PANEL.key)).toBeNull();
    fireEvent.pointerMove(left(), { clientX: 5000, pointerId: 4 });
    expect(value(left())).toBe('560');
    expect(window.localStorage.getItem(LEFT_PANEL.key)).toBeNull();
    fireEvent.pointerUp(left(), { pointerId: 4 });
    expect(window.localStorage.getItem(LEFT_PANEL.key)).toBe('560');
    fireEvent.pointerMove(left(), { clientX: 120, pointerId: 4 });
    expect(value(left())).toBe('560');
  });

  it.each(['pointerCancel', 'lostPointerCapture'] as const)('stops dragging on %s', (end) => {
    open();

    fireEvent.pointerDown(left(), { clientX: 100, pointerId: 4, button: 0 });
    fireEvent[end](left(), { pointerId: 4 });
    fireEvent.pointerMove(left(), { clientX: 200, pointerId: 4 });
    expect(value(left())).toBe('332');
  });

  it('ignores secondary buttons and non-primary pointers', () => {
    open();

    fireEvent.pointerDown(left(), { clientX: 100, pointerId: 4, button: 2 });
    fireEvent.pointerMove(left(), { clientX: 200, pointerId: 4 });
    fireEvent.pointerDown(left(), { clientX: 100, pointerId: 5, button: 0, isPrimary: false });
    fireEvent.pointerMove(left(), { clientX: 200, pointerId: 5 });
    expect(value(left())).toBe('332');
  });

  it('can be unmounted in the middle of a drag', () => {
    const { unmount } = render(<Editor {...props()} />);

    fireEvent.pointerDown(left(), { clientX: 100, pointerId: 4, button: 0 });
    expect(() => {
      unmount();
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 300 }));
    }).not.toThrow();
  });
});

describe('inspector panel', () => {
  it('appears with a section and resizes the other way', async () => {
    const user = open();
    expect(screen.queryByRole('separator', { name: 'Largura dos ajustes' })).toBeNull();

    await select(user);
    expect(value(right())).toBe('340');
    expect(right().getAttribute('aria-valuemin')).toBe('280');
    expect(right().getAttribute('aria-valuemax')).toBe('600');
    right().focus();
    await user.keyboard('{ArrowLeft}');
    expect(value(right())).toBe('356');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(value(right())).toBe('324');
    await user.keyboard('{End}');
    expect(value(right())).toBe('600');
    expect(window.localStorage.getItem(RIGHT_PANEL.key)).toBe('600');
    await user.dblClick(right());
    expect(value(right())).toBe('340');
  });

  it('drags to the left to grow', async () => {
    const user = open();
    await select(user);

    fireEvent.pointerDown(right(), { clientX: 500, pointerId: 2, button: 0 });
    fireEvent.pointerMove(right(), { clientX: 450, pointerId: 2 });
    expect(value(right())).toBe('390');
  });
});

describe('panel open state', () => {
  const aside = () => found(document.querySelector('aside'));

  it('closes with the panel button and reopens from the rail', async () => {
    const user = open();

    await user.click(screen.getByRole('button', { name: 'Fechar painel' }));
    expect(aside().hidden).toBe(true);
    expect(screen.queryByRole('separator', { name: 'Largura do painel' })).toBeNull();
    expect(window.localStorage.getItem(CLOSED_KEY)).toBe('true');
    expect(screen.getByRole('tab', { name: 'Página' }).getAttribute('aria-selected')).toBe('false');

    await user.click(screen.getByRole('tab', { name: 'Página' }));
    expect(aside().hidden).toBe(false);
    expect(window.localStorage.getItem(CLOSED_KEY)).toBe('false');
  });

  it('closes when the active tab is clicked and opens when another is', async () => {
    const user = open();

    await user.click(screen.getByRole('tab', { name: 'Página' }));
    expect(aside().hidden).toBe(true);
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));
    expect(aside().hidden).toBe(false);
    expect(screen.getByRole('tab', { name: 'Aparência' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('starts closed when it was left closed', () => {
    window.localStorage.setItem(CLOSED_KEY, 'true');
    open();

    expect(aside().hidden).toBe(true);
  });

  it('keeps the alerts visible while the panel is closed', async () => {
    const user = await openWithConflict();

    await user.click(screen.getByRole('button', { name: 'Close panel' }));

    expect(aside().hidden).toBe(true);
    expectConflictNotice();
  });
});

describe('interface theme', () => {
  const toggle = (name: string) => screen.getByRole('button', { name });

  it('follows the system until it is toggled', async () => {
    const user = open();

    expect(document.documentElement.dataset.theme).toBeUndefined();
    await user.click(toggle('Usar tema escuro'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    await user.click(toggle('Usar tema claro'));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('starts dark when the system is dark and writes the cookie on toggle', async () => {
    Object.assign(window, { matchMedia: () => ({ matches: true }) });
    const cookie = vi.spyOn(document, 'cookie', 'set');
    const user = open();

    await user.click(toggle('Usar tema claro'));
    expect(cookie).toHaveBeenCalledWith(uiThemeCookie('light'));
  });

  it('shows the theme chosen on the server', () => {
    open({ uiTheme: 'dark' });

    expect(toggle('Usar tema claro')).toBeTruthy();
  });

  it('renders the saved theme on the server so the first frame matches', () => {
    const markup = renderToString(<Editor {...props({ uiTheme: 'dark' })} />);

    expect(markup).toContain('aria-label="Usar tema claro"');
    expect(renderToString(<Editor {...props({ uiTheme: 'light' })} />)).toContain(
      'aria-label="Usar tema escuro"',
    );
  });

  it('writes a host-only cookie for the whole site', () => {
    const cookie = uiThemeCookie('dark');

    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');
    expect(cookie).not.toContain('Domain');
    expect(cookie.startsWith('__Host-')).toBe(true);
  });
});

describe('mockup details', () => {
  it('shows the subtitle of the tab under the title of the panel', () => {
    open();

    expect(screen.getByText('Ordem das seções e primeiros passos.')).toBeTruthy();
  });

  it('reserves the bold width of every device label so selecting shifts nothing', () => {
    open();
    const label = screen.getByRole('radio', { name: 'Tablet' }).closest('label');

    expect(label?.querySelector('[aria-hidden="true"].font-semibold')?.textContent).toBe('Tablet');
    expect(label?.className).toContain('flex-[1_1_auto]');
  });

  it('hints at the tools when the panel is closed', async () => {
    const user = open();
    expect(screen.queryByText('Escolha uma ferramenta à esquerda')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Fechar painel' }));
    expect(screen.getByText('Escolha uma ferramenta à esquerda')).toBeTruthy();
  });

  it('sizes the panels like the mockup and outlines the selection in a fixed colour', async () => {
    const user = open();
    await select(user);

    const left = found(document.querySelector('aside')).style;
    const right = found(document.querySelectorAll('aside')[1]).style;
    expect([left.flex, left.minWidth]).toEqual(['0 0 332px', '240px']);
    expect([right.flex, right.minWidth]).toEqual(['0 0 340px', '280px']);
    expect(screen.getByTestId('canvas').className).toContain('outline-[#0e6e78]');
  });

  it('keeps the phone ring over the thin ring', async () => {
    const user = open();

    await user.click(screen.getByRole('radio', { name: 'Celular' }));
    expect(frame().className).toContain('0_0_0_1px_rgba(0,0,0,0.06),0_0_0_10px_#1b1a1f');
  });
});

describe('device preview', () => {
  const device = (name: string) => screen.getByRole('radio', { name });

  it('keeps the nominal width of each device and changes nothing else', async () => {
    const user = open();
    const before = value(left());

    expect(frame().style.width).toBe('1200px');
    await user.click(device('Tablet'));
    expect(frame().style.width).toBe('820px');
    await user.click(device('Celular'));
    expect(frame().style.width).toBe('390px');
    await user.click(device('Computador'));
    expect(frame().style.width).toBe('1200px');
    expect(value(left())).toBe(before);
  });

  it('works from the keyboard and is a named group', async () => {
    const user = open();

    expect(screen.getByRole('group', { name: 'Prévia do site' })).toBeTruthy();
    device('Computador').focus();
    await user.keyboard('{ArrowRight}');
    expect(frame().style.width).toBe('820px');
  });

  it('uses the catalog of the editor language', () => {
    open({ locale: 'en' });

    expect(screen.getByRole('separator', { name: 'Panel width' })).toBeTruthy();
    expect(device('Phone')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close panel' })).toBeTruthy();
  });
});

describe('hydration', () => {
  it('renders the same markup on the server and the client with stored values', async () => {
    window.localStorage.setItem(LEFT_PANEL.key, '420');
    window.localStorage.setItem(CLOSED_KEY, 'true');
    document.documentElement.dataset.theme = 'dark';
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const markup = renderToString(<Editor {...props()} />);
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = markup;

    await act(async () => {
      hydrateRoot(container, <Editor {...props()} />);
      await Promise.resolve();
    });

    expect(error).not.toHaveBeenCalled();
    expect(markup).toContain('flex:0 0 332px');
    expect(within(container).queryByRole('separator', { name: 'Largura do painel' })).toBeNull();
  });
});

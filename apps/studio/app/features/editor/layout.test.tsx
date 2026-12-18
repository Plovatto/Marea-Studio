import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KEYS,
  PANEL_DEFAULT,
  PANEL_MAX,
  PANEL_MIN,
  clampWidth,
  parseCollapsed,
  parseTheme,
  parseWidth,
} from './layout-prefs.ts';
import { found, open } from './render-editor.tsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const separator = () => screen.getByRole('separator', { name: 'Largura do painel' });
const columns = () =>
  found(document.querySelector<HTMLElement>('div.grid.min-h-0')).style.gridTemplateColumns;

describe('stored values', () => {
  it('keeps widths inside the range', () => {
    expect(clampWidth(10)).toBe(PANEL_MIN);
    expect(clampWidth(9000)).toBe(PANEL_MAX);
    expect(clampWidth(300.4)).toBe(300);
  });

  it.each([null, '', 'abc', '99999', '-5', '3.5', '100', '401', '0x120', ' 300'])(
    'falls back to the default width for %j',
    (raw) => {
      expect(parseWidth(raw)).toBe(PANEL_DEFAULT);
    },
  );

  it('accepts a width inside the range', () => {
    expect(parseWidth('300')).toBe(300);
    expect(parseWidth(String(PANEL_MIN))).toBe(PANEL_MIN);
    expect(parseWidth(String(PANEL_MAX))).toBe(PANEL_MAX);
  });

  it('accepts only the closed sets for collapse and theme', () => {
    expect(parseCollapsed('true')).toBe(true);
    expect(parseCollapsed('yes')).toBe(false);
    expect(parseCollapsed(null)).toBe(false);
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('neon')).toBe('system');
    expect(parseTheme(null)).toBe('system');
  });
});

describe('panel width', () => {
  it('exposes the separator with its range and the default width', () => {
    open();

    expect(separator().getAttribute('aria-valuenow')).toBe(String(PANEL_DEFAULT));
    expect(separator().getAttribute('aria-valuemin')).toBe(String(PANEL_MIN));
    expect(separator().getAttribute('aria-valuemax')).toBe(String(PANEL_MAX));
    expect(separator().tabIndex).toBe(0);
    expect(columns()).toMatch(/^320px/);
  });

  it('resizes with the arrow keys, Shift, Home and End, and remembers it', async () => {
    const user = open();

    separator().focus();
    await user.keyboard('{ArrowLeft}');
    expect(separator().getAttribute('aria-valuenow')).toBe('304');
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(separator().getAttribute('aria-valuenow')).toBe('368');
    await user.keyboard('{End}');
    expect(separator().getAttribute('aria-valuenow')).toBe(String(PANEL_MAX));
    await user.keyboard('{ArrowRight}');
    expect(separator().getAttribute('aria-valuenow')).toBe(String(PANEL_MAX));
    await user.keyboard('{Home}');
    expect(columns()).toMatch(/^240px/);
    expect(window.localStorage.getItem(KEYS.width)).toBe(String(PANEL_MIN));
  });

  it('starts from the stored width and ignores a corrupted one', () => {
    window.localStorage.setItem(KEYS.width, '360');
    open();
    expect(separator().getAttribute('aria-valuenow')).toBe('360');
    cleanup();

    window.localStorage.setItem(KEYS.width, 'wide');
    open();
    expect(separator().getAttribute('aria-valuenow')).toBe(String(PANEL_DEFAULT));
  });

  it('resizes by dragging and clamps the result', () => {
    open();
    const move = (clientX: number) => {
      act(() => {
        window.dispatchEvent(new MouseEvent('pointermove', { clientX }));
      });
    };

    fireEvent.pointerDown(separator());
    move(350);
    expect(separator().getAttribute('aria-valuenow')).toBe('350');
    move(5000);
    expect(separator().getAttribute('aria-valuenow')).toBe(String(PANEL_MAX));
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup'));
    });
    move(260);
    expect(separator().getAttribute('aria-valuenow')).toBe(String(PANEL_MAX));
  });

  it('collapses and expands the panel and remembers it', async () => {
    const user = open();

    await user.click(screen.getByRole('button', { name: 'Recolher painel' }));
    expect(found(document.querySelector('aside')).hidden).toBe(true);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(columns()).toMatch(/^0px/);
    expect(window.localStorage.getItem(KEYS.collapsed)).toBe('true');

    const expand = screen.getByRole('button', { name: 'Expandir painel' });
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    await user.click(expand);
    expect(found(document.querySelector('aside')).hidden).toBe(false);
    expect(columns()).toMatch(/^320px/);
    cleanup();

    window.localStorage.setItem(KEYS.collapsed, 'true');
    open();
    expect(screen.getByRole('button', { name: 'Expandir painel' })).toBeTruthy();
  });
});

describe('editor theme', () => {
  const choice = (name: string) => screen.getByRole('radio', { name });
  const attribute = () => document.documentElement.dataset.theme;

  it('follows the system by default', () => {
    open();

    expect(attribute()).toBeUndefined();
    expect(choice('Sistema')).toHaveProperty('checked', true);
  });

  it('applies and remembers the chosen theme, then clears it on leaving', async () => {
    const user = open();

    await user.click(choice('Escuro'));
    expect(attribute()).toBe('dark');
    expect(window.localStorage.getItem(KEYS.theme)).toBe('dark');
    await user.click(choice('Claro'));
    expect(attribute()).toBe('light');
    await user.click(choice('Sistema'));
    expect(attribute()).toBeUndefined();
    await user.click(choice('Escuro'));
    cleanup();
    expect(attribute()).toBeUndefined();
  });

  it('restores a stored choice and ignores an invalid one', () => {
    window.localStorage.setItem(KEYS.theme, 'light');
    open();
    expect(attribute()).toBe('light');
    cleanup();

    window.localStorage.setItem(KEYS.theme, 'neon');
    open();
    expect(attribute()).toBeUndefined();
    expect(choice('Sistema')).toHaveProperty('checked', true);
  });
});

describe('device preview', () => {
  const frame = () => screen.getByTestId('frame');
  const device = (name: string) => screen.getByRole('radio', { name });

  it('changes only the width of the frame', async () => {
    const user = open();
    const before = columns();

    expect(frame().style.width).toBe('');
    await user.click(device('Tablet'));
    expect(frame().style.width).toBe('768px');
    await user.click(device('Celular'));
    expect(frame().style.width).toBe('390px');
    await user.click(device('Computador'));
    expect(frame().style.width).toBe('');
    expect(columns()).toBe(before);
  });

  it('works from the keyboard', async () => {
    const user = open();

    device('Computador').focus();
    await user.keyboard('{ArrowRight}');
    expect(frame().style.width).toBe('768px');
    await user.keyboard('{ArrowRight}');
    expect(frame().style.width).toBe('390px');
  });

  it('is a named group', () => {
    open();

    expect(screen.getByRole('group', { name: 'Prévia do site' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Tema do editor' })).toBeTruthy();
  });

  it('uses the catalog of the editor language', () => {
    open({ locale: 'en' });

    expect(screen.getByRole('separator', { name: 'Panel width' })).toBeTruthy();
    expect(device('Phone')).toBeTruthy();
  });
});

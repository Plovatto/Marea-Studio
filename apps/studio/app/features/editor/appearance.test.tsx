import { BUTTON_STYLES, CARD_STYLES, RADII } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setTheme } from './ops.ts';
import { open, site } from './render-editor.tsx';

async function openAppearance(...groups: string[]) {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Aparência' }));
  for (const name of groups) await user.click(screen.getByRole('button', { name }));
  return user;
}

const style = () =>
  document.querySelector('[data-testid="canvas"] .mb-site')?.getAttribute('style') ?? '';
const field = (role: string, name: string) => screen.getByRole(role, { name });
const input = (role: string, name: string) => screen.getByRole<HTMLInputElement>(role, { name });
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

describe('theme operation', () => {
  it('keeps the same site when the value does not change', () => {
    expect(setTheme(site, 'radius', site.theme.radius)).toBe(site);
  });
});

describe('editor tabs', () => {
  it('switches with the arrow keys and keeps only one tab focusable', async () => {
    const user = await openAppearance();

    await user.keyboard('{ArrowLeft}');

    expect(field('tab', 'Página').getAttribute('aria-selected')).toBe('true');
    expect(field('tab', 'Aparência').tabIndex).toBe(-1);
    expect(document.activeElement).toBe(field('tab', 'Página'));
  });
});

describe('appearance', () => {
  it('applies a typed color and undoes the whole edit at once', async () => {
    const user = await openAppearance();
    const hex = input('textbox', 'Destaque');

    await user.clear(hex);
    await user.type(hex, '#112233');
    expect(style()).toContain('--mb-accent: #112233');
    await user.tab();
    await user.click(undo());

    expect(hex.value).toBe(site.theme.accent);
  });

  it('ignores a color that is not hex', async () => {
    const user = await openAppearance();
    const hex = input('textbox', 'Destaque');

    await user.clear(hex);
    await user.type(hex, 'red');

    expect(hex.getAttribute('aria-invalid')).toBe('true');
    expect(undo().disabled).toBe(true);
  });

  it('changes fonts, corners and buttons on the canvas', async () => {
    const user = await openAppearance('Botões', 'Cantos');

    await user.click(field('button', 'Fonte dos títulos: Space Grotesk'));
    await user.click(screen.getByRole('option', { name: /^Lora/ }));
    await user.click(field('radio', 'Redondos'));
    await user.click(
      within(field('group', 'Estilo do botão')).getByRole('radio', { name: 'Neon' }),
    );
    await user.click(
      within(field('group', 'Texto do botão')).getByRole('radio', { name: 'MAIÚSCULAS' }),
    );

    expect(style()).toContain("--mb-font-heading: 'Lora'");
    expect(style()).toContain('--mb-radius: 32px');
    expect(document.querySelector('.mb-button[data-style="neon"]')).not.toBeNull();
    expect(document.querySelector('.mb-button[data-upper="true"]')).not.toBeNull();
  });

  it('changes the card style on the canvas and undoes it', async () => {
    const user = await openAppearance('Cartões');
    const cards = () => within(field('group', 'Estilo do cartão'));
    const neon = () => document.querySelector('[data-testid="canvas"] .mb-card[data-style="neon"]');

    await user.click(cards().getByRole('radio', { name: 'Neon' }));
    expect(neon()).not.toBeNull();
    await user.click(undo());

    expect(neon()).toBeNull();
  });

  it('offers every button style, card style and corner with the current one checked', async () => {
    await openAppearance('Botões', 'Cartões', 'Cantos');
    const radios = (name: string) =>
      within(field('group', name)).getAllByRole<HTMLInputElement>('radio');

    for (const [name, total] of [
      ['Estilo do botão', BUTTON_STYLES.length],
      ['Estilo do cartão', CARD_STYLES.length],
      ['Cantos de botões, cartões e imagens', RADII.length],
    ] as const) {
      expect(radios(name)).toHaveLength(total);
      expect(radios(name).filter((radio) => radio.checked)).toHaveLength(1);
    }
  });

  it('undoes one button option at a time', async () => {
    const user = await openAppearance('Botões');
    const upper = within(field('group', 'Texto do botão')).getByRole<HTMLInputElement>('radio', {
      name: 'MAIÚSCULAS',
    });
    const arrow = () => field('switch', 'Setinha no final →');
    const before = arrow().getAttribute('aria-checked');

    await user.click(upper);
    await user.click(arrow());
    expect(arrow().getAttribute('aria-checked')).toBe(String(before !== 'true'));
    await user.click(undo());

    expect(arrow().getAttribute('aria-checked')).toBe(before);
    expect(upper.checked).toBe(!site.theme.buttonUpper);
  });
});

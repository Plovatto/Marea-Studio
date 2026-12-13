import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setTheme } from './ops.ts';
import { open, site } from './render-editor.tsx';

async function openAppearance() {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Aparência' }));
  return user;
}

const style = () =>
  document.querySelector('[data-testid="canvas"] .mb-site')?.getAttribute('style') ?? '';
const field = (role: string, name: string) => screen.getByRole(role, { name });
const input = (role: string, name: string) => screen.getByRole<HTMLInputElement>(role, { name });
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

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
    const user = await openAppearance();

    await user.click(field('button', 'Fonte dos títulos: Space Grotesk'));
    await user.click(screen.getByRole('option', { name: /^Lora/ }));
    await user.selectOptions(field('combobox', 'Cantos'), '32');
    await user.selectOptions(field('combobox', 'Estilo do botão'), 'neon');
    await user.click(field('checkbox', 'Botão em maiúsculas'));

    expect(style()).toContain("--mb-font-heading: 'Lora'");
    expect(style()).toContain('--mb-radius: 32px');
    expect(document.querySelector('.mb-button[data-style="neon"]')).not.toBeNull();
    expect(document.querySelector('.mb-button[data-upper="true"]')).not.toBeNull();
  });

  it('undoes one checkbox toggle at a time', async () => {
    const user = await openAppearance();
    const upper = input('checkbox', 'Botão em maiúsculas');
    const arrow = input('checkbox', 'Seta no botão');
    const before = arrow.checked;

    await user.click(upper);
    await user.click(arrow);
    await user.click(undo());

    expect(arrow.checked).toBe(before);
    expect(upper.checked).toBe(!site.theme.buttonUpper);
  });
});

import { BUTTON_STYLES, CARD_STYLES, RADII } from '@marea/schema';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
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
const field = (role: string, name: string) => screen.getByRole<HTMLInputElement>(role, { name });
const picker = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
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

    expect(field('tab', 'Adicionar').getAttribute('aria-selected')).toBe('true');
    expect(field('tab', 'Aparência').tabIndex).toBe(-1);
    expect(field('tab', 'Página').tabIndex).toBe(-1);
    expect(document.activeElement).toBe(field('tab', 'Adicionar'));
  });
});

describe('appearance', () => {
  it('applies a swatch color in one step and undoes it', async () => {
    const user = await openAppearance();
    const violet = () => field('button', 'Violeta');

    expect(violet().getAttribute('aria-pressed')).toBe('false');
    await user.click(violet());
    expect(violet().getAttribute('aria-pressed')).toBe('true');
    expect(style()).toContain('--mb-accent: #8B7CFF');
    await user.click(undo());

    expect(violet().getAttribute('aria-pressed')).toBe('false');
    expect(style()).toContain(`--mb-accent: ${site.theme.accent}`);
    expect(undo().disabled).toBe(true);
  });

  it('takes any color from the native pickers of the brand, support and page colors', async () => {
    await openAppearance();

    fireEvent.change(picker('Escolher outra cor'), {
      target: { value: '#112233' },
    });
    expect(style()).toContain('--mb-accent: #112233');
    fireEvent.change(picker('Escolher outra cor de apoio'), { target: { value: '#445566' } });
    expect(style()).toContain('--mb-accent2: #445566');
    fireEvent.change(picker('Outra cor de fundo'), { target: { value: '#778899' } });
    expect(style()).toMatch(/#778899|rgb\(119, 136, 153\)/i);
  });

  it('records one undo step for a whole drag on the native picker', async () => {
    await openAppearance();
    const accent = picker('Escolher outra cor');

    for (const value of ['#111111', '#222222', '#333333']) {
      fireEvent.input(accent, { target: { value } });
    }
    expect(style()).toContain('--mb-accent: #333333');
    fireEvent.change(accent);
    fireEvent.click(undo());

    expect(style()).toContain(`--mb-accent: ${site.theme.accent}`);
    expect(undo().disabled).toBe(true);
  });

  it('shows no hex text field and no duplicate names in the colors group', async () => {
    await openAppearance();

    expect(screen.queryByRole('textbox', { name: 'Destaque' })).toBeNull();
    expect(screen.getAllByText('Fundo da página')).toHaveLength(1);
  });

  it('applies a font pair as one undo step and marks it as chosen', async () => {
    const user = await openAppearance();
    const elegant = () => field('radio', 'Elegante: Instrument Serif + Inter');

    await user.click(elegant());
    expect(elegant().checked).toBe(true);
    expect(style()).toContain("--mb-font-heading: 'Instrument Serif'");
    expect(style()).toContain("--mb-font-body: 'Inter'");
    expect(style()).toContain('--mb-heading-weight: 400');
    await user.click(undo());

    expect(style()).toContain("--mb-font-heading: 'Space Grotesk'");
    expect(style()).toContain('--mb-heading-weight: 600');
    expect(undo().disabled).toBe(true);
  });

  it('changes fonts, corners and buttons on the canvas', async () => {
    const user = await openAppearance('Botões', 'Cantos e ritmo');

    await user.click(field('radio', 'Títulos'));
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
    await openAppearance('Botões', 'Cartões', 'Cantos e ritmo');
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
    const arrow = () => field('switch', 'Setinha no final');
    const before = arrow().getAttribute('aria-checked');

    await user.click(upper);
    await user.click(arrow());
    expect(arrow().getAttribute('aria-checked')).toBe(String(before !== 'true'));
    await user.click(undo());

    expect(arrow().getAttribute('aria-checked')).toBe(before);
    expect(upper.checked).toBe(!site.theme.buttonUpper);
  });
});

import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open } from './render-editor.tsx';

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');
const canvasSection = (type: string) =>
  found(document.querySelector<HTMLElement>(`[data-testid="canvas"] section[data-type="${type}"]`));
const motion = (type: string, name: string) =>
  canvasSection(type).style.getPropertyValue(`--mb-an-${name}`);
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const group = (name: string) => within(screen.getByRole('group', { name }));
const heading = () => within(screen.getByTestId('canvas')).getByRole('heading', { level: 1 });
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

async function openAnimation(row = 0, name = 'Topo', locale: 'pt-BR' | 'en' = 'pt-BR') {
  const user = open({ locale });
  await user.click(within(found(rows()[row])).getByRole('button', { name }));
  await user.click(screen.getByRole('tab', { name: locale === 'en' ? 'Animation' : 'Animação' }));
  return user;
}

afterEach(cleanup);

describe('animation tab', () => {
  it('lists the parts of the section and starts on the title', async () => {
    await openAnimation();

    const parts = group('Qual parte você quer animar?').getAllByRole<HTMLInputElement>('radio');
    expect(parts.map((part) => part.value)).toEqual(['titulo', 'texto', 'botoes', 'midia']);
    expect(radio('Título').checked).toBe(true);
    expect(radio('Desfoque').checked).toBe(true);
    expect(screen.queryByRole('group', { name: 'Quando o mouse passa por cima' })).toBeNull();
  });

  it('changes how a part enters and turns it off with a second click', async () => {
    const user = await openAnimation();

    await user.click(radio('Da esquerda'));
    expect(motion('hero', 'titulo')).toContain('mb-in-esq 1100ms');

    await user.click(radio('Da esquerda'));
    expect(radio('Sem animação').checked).toBe(true);
    expect(motion('hero', 'titulo')).toBe('');
  });

  it('sets the speed, the loop and the hover of the buttons', async () => {
    const user = await openAnimation();

    await user.click(radio('Botões'));
    await user.click(radio('Lenta'));
    await user.click(radio('Pulsar'));
    await user.click(
      group('Quando o mouse passa por cima').getByRole('button', { name: 'Crescer' }),
    );

    expect(motion('hero', 'botoes')).toContain('mb-in-surgir 1300ms');
    expect(motion('hero', 'botoes')).toContain('mb-loop-pulsar');
    expect(canvasSection('hero').getAttribute('data-hover-botoes')).toBe('crescer');
  });

  it('opens the fine controls and keeps a slider drag as one undo step', async () => {
    const user = await openAnimation();

    await user.click(screen.getByRole('button', { name: 'Mais opções' }));
    const duration = screen.getByRole<HTMLInputElement>('slider', { name: 'Duração' });
    fireEvent.change(duration, { target: { value: '1500' } });
    fireEvent.change(duration, { target: { value: '1600' } });
    fireEvent.focusOut(duration);

    expect(duration.getAttribute('aria-valuetext')).toBe('1,6 s');
    expect(motion('hero', 'titulo')).toContain('1600ms');
    await user.click(undo());
    expect(motion('hero', 'titulo')).toContain('1100ms');
  });

  it('shows the item sequence only for items', async () => {
    const user = await openAnimation(1, 'Benefícios');

    await user.click(screen.getByRole('button', { name: 'Mais opções' }));
    expect(screen.queryByRole('slider', { name: 'Um item depois do outro' })).toBeNull();
    await user.click(radio('Cartões / itens'));

    expect(screen.getByRole('slider', { name: 'Um item depois do outro' })).toBeTruthy();
    expect(group('Quando o mouse passa por cima').getAllByRole('button')).toHaveLength(6);
  });

  it('applies a ready combination to the whole section', async () => {
    const user = await openAnimation();

    await user.click(screen.getByRole('button', { name: /^Sem animação/ }));

    expect(canvasSection('hero').getAttribute('style')).not.toContain('--mb-an-');
    expect(canvasSection('hero').hasAttribute('data-hover-botoes')).toBe(false);
  });

  it('uses the animation of one section in all of them', async () => {
    const user = await openAnimation();

    await user.click(screen.getByRole('button', { name: /^Divertido/ }));
    await user.click(screen.getByRole('button', { name: 'Usar em todas as seções' }));

    expect(motion('cta', 'titulo')).toBe(motion('hero', 'titulo'));
    expect(motion('cta', 'titulo')).toContain('mb-in-elastico');
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'Animação aplicada em todas as seções',
    );
  });

  it('follows the editor language', async () => {
    await openAnimation(0, 'Topo', 'en');

    expect(screen.getByRole('group', { name: 'Which part do you want to animate?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy();
  });
});

describe('animating from the page', () => {
  it('opens the animation tab on the picked part and stays there while picking others', async () => {
    const user = open();

    await user.click(heading());
    await user.click(screen.getByRole('button', { name: 'Animar' }));

    expect(screen.getByRole('tab', { name: 'Animação' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(radio('Título').checked).toBe(true);

    const lead = found(document.querySelector<HTMLElement>('[data-testid="canvas"] .mb-lead'));
    await user.click(lead);

    expect(screen.getByRole('tab', { name: 'Animação' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(radio('Textos').checked).toBe(true);
  });
});

describe('animation rhythm', () => {
  it('slows every animation down when the rhythm is calm', async () => {
    const user = open();
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));
    await user.click(screen.getByRole('button', { name: 'Cantos e ritmo' }));

    const rhythm = group('Ritmo das animações');
    expect(rhythm.getByRole<HTMLInputElement>('radio', { name: 'Normal' }).checked).toBe(true);
    await user.click(rhythm.getByRole('radio', { name: 'Calmo' }));

    expect(rhythm.getByRole<HTMLInputElement>('radio', { name: 'Calmo' }).checked).toBe(true);
    expect(motion('hero', 'titulo')).toContain('mb-in-desfoque 1397ms');
  });
});

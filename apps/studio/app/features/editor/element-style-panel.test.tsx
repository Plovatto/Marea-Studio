import { STYLE_RANGES, STYLE_SHADOW_REACH } from '@marea/schema';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NEW_SHADOW } from './element-style.ts';
import { found, open } from './render-editor.tsx';

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });
const redo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Refazer' });
const slider = (name: string) => screen.getByRole<HTMLInputElement>('slider', { name });
const combo = (name: string) => screen.getByRole('combobox', { name });
const group = (name: string) => screen.getByRole('button', { name });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const blocked = (name: string) => button(name).getAttribute('aria-disabled') === 'true';

async function openStyle(row = 0, name = 'Topo') {
  const user = open({ locale: 'pt-BR' });
  await user.click(within(found(rows()[row])).getByRole('button', { name }));
  await user.click(screen.getByRole('tab', { name: 'Estilo' }));
  return user;
}

afterEach(cleanup);

describe('element style tab', () => {
  it('starts on the whole section with the fill open and nothing to clear', async () => {
    await openStyle();

    expect(combo('Parte a estilizar')).toHaveProperty('value', 'section');
    expect(group('Preenchimento').getAttribute('aria-expanded')).toBe('true');
    expect(group('Vidro').getAttribute('aria-expanded')).toBe('false');
    expect(blocked('Limpar esta parte')).toBe(true);
  });

  it('builds a gradient with stops and undoes each step', async () => {
    const user = await openStyle();

    await user.click(button('Adicionar camada de preenchimento'));
    expect(
      within(screen.getByRole('group', { name: 'Camada 1' })).getByRole('button', {
        name: 'Remover camada 1',
      }),
    ).toBeTruthy();
    await user.selectOptions(combo('Tipo da camada 1'), 'linear');
    expect(screen.getByRole('group', { name: 'Ponto 2' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Ponto 3' })).toBeNull();
    expect(blocked('Remover ponto 1')).toBe(true);

    await user.click(button('Adicionar ponto'));
    expect(screen.getByRole('group', { name: 'Ponto 3' })).toBeTruthy();
    expect(blocked('Remover ponto 1')).toBe(false);
    expect(slider('Ângulo').max).toBe(String(STYLE_RANGES.angle.max));

    await user.click(undo());
    expect(screen.queryByRole('group', { name: 'Ponto 3' })).toBeNull();
    await user.click(undo());
    expect(combo('Tipo da camada 1')).toHaveProperty('value', 'solid');
    await user.click(undo());
    expect(screen.queryByRole('group', { name: 'Camada 1' })).toBeNull();
    await user.click(redo());
    expect(screen.getByRole('group', { name: 'Camada 1' })).toBeTruthy();
  });

  it('stops at the layer limit and at the stop limits', async () => {
    const user = await openStyle();

    for (let layer = 0; layer < STYLE_RANGES.layers.max; layer += 1) {
      await user.click(button('Adicionar camada de preenchimento'));
    }
    expect(blocked('Adicionar camada de preenchimento')).toBe(true);
    expect(screen.getAllByRole('group', { name: /^Camada \d$/ })).toHaveLength(
      STYLE_RANGES.layers.max,
    );

    await user.selectOptions(combo('Tipo da camada 1'), 'linear');
    for (let stop = 2; stop < STYLE_RANGES.stops.max; stop += 1) {
      await user.click(button('Adicionar ponto'));
    }
    expect(blocked('Adicionar ponto')).toBe(true);
    expect(screen.getAllByRole('group', { name: /^Ponto \d$/ })).toHaveLength(
      STYLE_RANGES.stops.max,
    );
  });

  it('keeps the position of a stop between its neighbours', async () => {
    const user = await openStyle();

    await user.click(button('Adicionar camada de preenchimento'));
    await user.selectOptions(combo('Tipo da camada 1'), 'linear');
    await user.click(button('Adicionar ponto'));
    const middle = slider('Posição do ponto 2');
    expect([middle.min, middle.max]).toEqual(['0', '100']);
    fireEvent.change(middle, { target: { value: '30' } });
    fireEvent.pointerUp(middle);

    expect([slider('Posição do ponto 1').min, slider('Posição do ponto 1').max]).toEqual([
      '0',
      '30',
    ]);
    expect([slider('Posição do ponto 3').min, slider('Posição do ponto 3').max]).toEqual([
      '30',
      '100',
    ]);
  });

  it('turns glass on with the ranges of the contract', async () => {
    const user = await openStyle();

    await user.click(group('Vidro'));
    await user.click(screen.getByRole('switch', { name: 'Efeito de vidro' }));
    const blur = slider('Desfoque');
    expect([blur.min, blur.max]).toEqual([
      String(STYLE_RANGES.glassBlur.min),
      String(STYLE_RANGES.glassBlur.max),
    ]);
    expect(slider('Reforço das cores').max).toBe(String(STYLE_RANGES.glassSaturation.max));
    expect(slider('Força da cor').min).toBe(String(STYLE_RANGES.glassOpacity.min));
  });

  it('makes a whole slider drag one undo step', async () => {
    const user = await openStyle();

    await user.click(group('Sombras'));
    await user.click(button('Adicionar sombra'));
    const down = slider('Na vertical');
    expect(down.value).toBe('4');
    fireEvent.change(down, { target: { value: '5' } });
    fireEvent.change(down, { target: { value: '6' } });
    fireEvent.change(down, { target: { value: '7' } });
    fireEvent.pointerUp(down);

    expect(slider('Na vertical').value).toBe('7');
    await user.click(undo());
    expect(slider('Na vertical').value).toBe('4');
  });

  it('keeps the reach of a shadow inside the contract while its offset moves', async () => {
    const user = await openStyle();

    await user.click(group('Sombras'));
    await user.click(button('Adicionar sombra'));
    const { outer } = STYLE_SHADOW_REACH;

    expect(slider('Desfoque').max).toBe(String(outer - NEW_SHADOW.y));
    expect(slider('Na vertical').max).toBe(String(outer - NEW_SHADOW.blur));
    fireEvent.change(slider('Na vertical'), { target: { value: String(outer - NEW_SHADOW.blur) } });
    fireEvent.pointerUp(slider('Na vertical'));

    expect(slider('Desfoque').max).toBe(String(NEW_SHADOW.blur));
    expect(slider('Desfoque').value).toBe(String(NEW_SHADOW.blur));
  });

  it('lists the shadows up to the limit and removes one by name', async () => {
    const user = await openStyle();

    await user.click(group('Sombras'));
    for (let shadow = 0; shadow < STYLE_RANGES.shadows.max; shadow += 1) {
      await user.click(button('Adicionar sombra'));
    }
    expect(blocked('Adicionar sombra')).toBe(true);
    await user.click(button('Remover sombra 2'));
    expect(screen.getAllByRole('group', { name: /^Sombra \d$/ })).toHaveLength(
      STYLE_RANGES.shadows.max - 1,
    );
    expect(blocked('Adicionar sombra')).toBe(false);
  });

  it('offers filters and blend only for images, and no radius for the background veil', async () => {
    const user = await openStyle();

    await user.selectOptions(combo('Parte a estilizar'), 'image');
    await user.click(group('Opacidade e filtros'));
    expect(slider('Brilho').min).toBe(String(STYLE_RANGES.brightness.min));
    expect(combo('Mistura com o que está atrás')).toBeTruthy();

    await user.selectOptions(combo('Parte a estilizar'), 'card');
    expect(screen.queryByRole('slider', { name: 'Brilho' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Mistura com o que está atrás' })).toBeNull();

    await user.selectOptions(combo('Parte a estilizar'), 'background');
    expect(screen.queryByRole('button', { name: 'Cantos' })).toBeNull();
  });

  it('limits the radius of a title and lets a button go fully round', async () => {
    const user = await openStyle();

    await user.selectOptions(combo('Parte a estilizar'), 'title');
    await user.click(group('Cantos'));
    expect(slider('Todos os cantos').max).toBe(String(STYLE_RANGES.titleRadius.max));
    expect(screen.queryByRole('switch', { name: 'Totalmente arredondado' })).toBeNull();

    await user.selectOptions(combo('Parte a estilizar'), 'button');
    expect(slider('Todos os cantos').max).toBe(String(STYLE_RANGES.radius.max));
    await user.click(screen.getByRole('switch', { name: 'Totalmente arredondado' }));
    expect(screen.queryByRole('slider', { name: 'Todos os cantos' })).toBeNull();
    await user.click(button('Voltar os cantos ao padrão'));
    expect(slider('Todos os cantos').value).toBe('0');
  });

  it('allows one continuous animation per section and says why', async () => {
    const user = await openStyle();

    await user.selectOptions(combo('Parte a estilizar'), 'title');
    await user.click(group('Animação'));
    await user.selectOptions(combo('Animação'), 'float');
    expect(slider('Duração').min).toBe(String(STYLE_RANGES.continuousDuration.min));

    await user.selectOptions(combo('Parte a estilizar'), 'card');
    const options = within(combo('Animação'))
      .getAllByRole('option')
      .map((o) => o.getAttribute('value'));
    expect(options).toEqual(['none', 'fade_in', 'rise', 'pop']);
    expect(screen.getByText(/já tem uma animação contínua/)).toBeTruthy();
  });

  it('clears the style of the chosen part only', async () => {
    const user = await openStyle();

    await user.click(button('Adicionar camada de preenchimento'));
    expect(blocked('Limpar esta parte')).toBe(false);
    await user.selectOptions(combo('Parte a estilizar'), 'card');
    expect(blocked('Limpar esta parte')).toBe(true);
    await user.selectOptions(combo('Parte a estilizar'), 'section');
    await user.click(button('Limpar esta parte'));
    expect(screen.queryByRole('group', { name: 'Camada 1' })).toBeNull();
  });

  it('keeps the focus on the add button when a layer is removed or a limit is reached', async () => {
    const user = await openStyle();

    await user.click(button('Adicionar camada de preenchimento'));
    await user.click(button('Remover camada 1'));
    expect(document.activeElement).toBe(button('Adicionar camada de preenchimento'));

    for (let layer = 0; layer < STYLE_RANGES.layers.max; layer += 1) {
      await user.click(button('Adicionar camada de preenchimento'));
    }
    expect(blocked('Adicionar camada de preenchimento')).toBe(true);
    expect(document.activeElement).toBe(button('Adicionar camada de preenchimento'));
  });

  it('shows the default instead of 0 px for corners that were never set', async () => {
    const user = await openStyle();

    await user.click(group('Cantos'));
    expect(slider('Todos os cantos').getAttribute('aria-valuetext')).toBe('Padrão');
    fireEvent.change(slider('Todos os cantos'), { target: { value: '8' } });
    fireEvent.pointerUp(slider('Todos os cantos'));
    expect(slider('Todos os cantos').getAttribute('aria-valuetext')).toBe('8 px');
    expect(slider('Canto superior esquerdo').getAttribute('aria-valuetext')).toBe('8 px');
  });

  it('undoes with Ctrl+Z while a slider has the focus', async () => {
    const user = await openStyle();

    await user.click(group('Sombras'));
    await user.click(button('Adicionar sombra'));
    const down = slider('Na vertical');
    down.focus();
    fireEvent.change(down, { target: { value: '6' } });
    fireEvent.keyDown(down, { key: 'z', ctrlKey: true });

    expect(slider('Na vertical').value).toBe('4');
  });

  it('explains that a rotated image keeps its size at 100% or less', async () => {
    const user = await openStyle();

    await user.selectOptions(combo('Parte a estilizar'), 'image');
    await user.click(group('Tamanho e posição'));
    expect(screen.queryByText(/o tamanho fica em 100% ou menos/)).toBeNull();
    fireEvent.change(slider('Rotação'), { target: { value: '2' } });
    fireEvent.pointerUp(slider('Rotação'));

    expect(screen.getByText(/o tamanho fica em 100% ou menos/)).toBeTruthy();
    expect(slider('Tamanho').max).toBe('100');
  });
});

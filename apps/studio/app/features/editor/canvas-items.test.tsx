import { sideRoom } from '@marea/blocks';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { found, mockEditorPage, open, rect } from './render-editor.tsx';

const SECTION = rect(0, 0, 1200, 600);
const FRAME = rect(0, 0, 1200, 4000);
const CARD = rect(400, 100, 400, 200);
const ROOM = sideRoom(400, true, 1200);

const cards = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-type="benefits"] .mb-grid > li'));
const card = (index = 0) => found(cards()[index]);
const titleOf = (index = 0) =>
  found(card(index).querySelector<HTMLElement>('[data-field="title"]'));
const bar = () => screen.queryByRole('toolbar', { name: 'Ferramentas do item 1' });
const button = (name: string) => within(found(bar())).getByRole('button', { name });
const undoButton = () => screen.getByRole('button', { name: 'Desfazer' });
const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;
const place = (element: HTMLElement) => ({
  moved: element.hasAttribute('data-moved'),
  x: element.style.getPropertyValue('--mb-dx'),
  y: element.style.getPropertyValue('--mb-dy'),
  layer: element.style.getPropertyValue('--mb-layer'),
});
const AT_REST = { moved: false, x: '', y: '', layer: '' };
const guides = () => document.querySelectorAll('[data-edit-ui][aria-hidden="true"] span');

interface Pointer {
  altKey?: boolean;
  pointerType?: string;
}

function press(target: Element, from: [number, number], init: Pointer = {}) {
  fireEvent.pointerDown(target, {
    button: 0,
    pointerId: 7,
    clientX: from[0],
    clientY: from[1],
    ...init,
  });
}

function slide(target: Element, to: [number, number], init: Pointer = {}) {
  fireEvent.pointerMove(target, { pointerId: 7, clientX: to[0], clientY: to[1], ...init });
}

function release(target: Element) {
  fireEvent.pointerUp(target, { pointerId: 7 });
  fireEvent.lostPointerCapture(target, { pointerId: 7 });
}

function drag(target: HTMLElement, from: [number, number], to: [number, number], init?: Pointer) {
  press(target, from, init);
  slide(target, to, init);
  const during = place(card());
  release(target);
  return during;
}

async function selectCard() {
  const user = open();
  await user.click(card());
  expect(bar()).toBeTruthy();
  return user;
}

mockEditorPage((element) => {
  if (element.matches('section.mb-section')) return SECTION;
  if (element.matches('[data-testid="frame"]')) return FRAME;
  if (!element.matches('.mb-grid > li')) return CARD;
  const shift = (name: string) =>
    Number((element as HTMLElement).style.getPropertyValue(name) || 0);
  return rect(CARD.left + shift('--mb-dx'), CARD.top + shift('--mb-dy'), CARD.width, CARD.height);
});

describe('dragging a card with the pointer', () => {
  it('follows the pointer on the page and stores the place once on release, as one undo step', () => {
    open();

    const during = drag(card(), [500, 150], [530, 170]);

    expect(during).toEqual({ moved: true, x: '30', y: '20', layer: '' });
    expect(place(card())).toEqual({ moved: true, x: '30', y: '20', layer: '' });
    expect(place(card(1))).toEqual(AT_REST);
    expect(announced()).toBe('Item 1: horizontal 30 px, vertical 20 px, camada 0.');
    expect(undoButton()).toHaveProperty('disabled', false);
    fireEvent.click(undoButton());
    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('writes nothing to the history while the pointer is still moving', () => {
    open();

    press(card(), [500, 150]);
    slide(card(), [520, 160]);
    slide(card(), [540, 175]);
    slide(card(), [560, 190]);

    expect(place(card())).toEqual({ moved: true, x: '60', y: '40', layer: '' });
    expect(undoButton()).toHaveProperty('disabled', true);
    release(card());
    expect(undoButton()).toHaveProperty('disabled', false);
    fireEvent.click(undoButton());
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('keeps the card inside the section, with the same room as the other parts', () => {
    open();

    expect(drag(card(), [500, 150], [2500, 1150])).toEqual({
      moved: true,
      x: String(ROOM.max),
      y: '300',
      layer: '',
    });
    fireEvent.click(undoButton());
    expect(drag(card(), [500, 150], [-2500, -1150])).toEqual({
      moved: true,
      x: String(ROOM.min),
      y: '-100',
      layer: '',
    });
  });

  it('draws snap guides while dragging only, in the editor chrome', () => {
    open();

    press(card(), [500, 150]);
    slide(card(), [504, 150]);

    expect(place(card())).toEqual(AT_REST);
    expect(guides()).toHaveLength(2);
    expect(card().closest('[data-testid="frame"]')?.contains(found(guides()[0]))).toBe(true);
    release(card());
    expect(guides()).toHaveLength(0);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('snaps to the centre and lets Alt turn the snap off', () => {
    open();

    expect(drag(card(), [500, 150], [504, 150])).toEqual(AT_REST);
    expect(drag(card(), [500, 150], [504, 150], { altKey: true })).toEqual({
      moved: true,
      x: '4',
      y: '0',
      layer: '',
    });
  });

  it('is cancelled by Escape, announced, and does not select the card by the click that follows', () => {
    open();

    press(card(), [500, 150]);
    slide(card(), [540, 190]);
    expect(place(card()).moved).toBe(true);
    fireEvent.keyDown(card(), { key: 'Escape' });
    release(card());
    fireEvent.click(card());

    expect(place(card())).toEqual(AT_REST);
    expect(announced()).toBe('Movimento cancelado: item 1.');
    expect(guides()).toHaveLength(0);
    expect(bar()).toBeNull();
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('is cancelled when the browser cancels the pointer', () => {
    open();

    press(card(), [500, 150]);
    slide(card(), [540, 190]);
    fireEvent.pointerCancel(card(), { pointerId: 7 });

    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('ignores a press that does not move, and what is not an item of a movable section', () => {
    open();

    press(card(), [500, 150]);
    slide(card(), [501, 151]);
    release(card());
    expect(place(card())).toEqual(AT_REST);

    const heading = found(document.querySelector<HTMLElement>('[data-type="hero"] h1'));
    press(heading, [500, 150]);
    slide(heading, [560, 200]);
    release(heading);
    expect(heading.hasAttribute('data-moved')).toBe(false);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('selects the section and the card after the drag, so the tools appear', () => {
    open();

    drag(card(), [500, 150], [530, 170]);

    expect(bar()).toBeTruthy();
    expect(button('Redefinir posição')).toBeTruthy();
  });

  it('lets a click on the text of a dragged card select the text and keep the keys working', async () => {
    const user = open();
    drag(card(), [500, 150], [530, 170]);

    await user.click(titleOf());
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });

    expect(place(card()).x).toBe('31');
    expect(bar()).toBeTruthy();
  });

  it('keeps the click on the text of a card as it was', async () => {
    const user = open();

    await user.click(titleOf());

    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('shows the bar once a card selected by its text is moved with the keys', async () => {
    const user = open();
    await user.click(titleOf());

    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });

    expect(place(card()).x).toBe('1');
    expect(bar()).toBeTruthy();
  });

  it('keeps the click on an empty area of a card as it was: select the section, then unselect it', () => {
    open();
    const section = found(document.querySelector('[data-type="benefits"]'));

    fireEvent.click(card());
    expect(section.hasAttribute('data-selected')).toBe(true);
    expect(bar()).toBeTruthy();
    fireEvent.click(card());

    expect(section.hasAttribute('data-selected')).toBe(false);
    expect(bar()).toBeNull();
  });
});

describe('moving a card with the keyboard', () => {
  it('moves 1 pixel per arrow key and 10 with Shift, and a burst is one undo step', async () => {
    await selectCard();
    vi.useFakeTimers();

    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight', repeat: true });
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(titleOf(), { key: 'ArrowDown' });

    expect(place(card())).toEqual({ moved: true, x: '12', y: '1', layer: '' });
    expect(announced()).not.toContain('horizontal');
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(announced()).toBe('Item 1: horizontal 12 px, vertical 1 px, camada 0.');
    fireEvent.click(undoButton());
    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('makes a new undo step after a pause', async () => {
    await selectCard();
    vi.useFakeTimers();

    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });
    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(place(card()).x).toBe('2');
    fireEvent.click(undoButton());
    expect(place(card()).x).toBe('1');
    fireEvent.click(undoButton());
    expect(place(card())).toEqual(AT_REST);
  });

  it('stops at the edge of the section without a step that changes nothing', async () => {
    await selectCard();
    vi.useFakeTimers();

    for (let press_ = 0; press_ < 12; press_ += 1) {
      fireEvent.keyDown(titleOf(), { key: 'ArrowUp', shiftKey: true });
    }
    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(place(card()).y).toBe('-100');
    fireEvent.click(undoButton());
    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('cancels a burst with Escape', async () => {
    await selectCard();
    vi.useFakeTimers();

    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight' });
    fireEvent.keyDown(titleOf(), { key: 'Escape' });

    expect(place(card())).toEqual(AT_REST);
    expect(announced()).toBe('Movimento cancelado: item 1.');
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('leaves other keys and modified arrows alone', async () => {
    await selectCard();

    fireEvent.keyDown(titleOf(), { key: 'a' });
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight', ctrlKey: true });
    fireEvent.keyDown(titleOf(), { key: 'ArrowRight', altKey: true });

    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });
});

describe('the layer buttons on the floating bar', () => {
  it('lists the layer buttons, a move handle and no reset until the card moved', async () => {
    await selectCard();

    const names = within(found(bar()))
      .getAllByRole('button')
      .map((entry) => entry.getAttribute('aria-label'));
    expect(names).toEqual([
      'Trazer para frente',
      'Enviar para trás',
      'Trazer para o primeiro plano',
      'Enviar para o fundo',
    ]);
    expect(found(bar()).querySelector('[data-grip]')?.textContent).toBe('✥ Mover');
  });

  it('steps one layer, to the front and to the back, one undo step each', async () => {
    await selectCard();

    fireEvent.click(button('Trazer para frente'));
    expect(place(card())).toEqual({ moved: true, x: '0', y: '0', layer: '1' });
    expect(announced()).toBe('Item 1: camada 1.');
    fireEvent.click(button('Trazer para o primeiro plano'));
    expect(place(card()).layer).toBe('10');
    fireEvent.click(button('Enviar para trás'));
    expect(place(card()).layer).toBe('9');
    fireEvent.click(button('Enviar para o fundo'));
    expect(place(card()).layer).toBe('-10');
    fireEvent.click(undoButton());
    expect(place(card()).layer).toBe('9');
    fireEvent.click(undoButton());
    expect(place(card()).layer).toBe('10');
    fireEvent.click(undoButton());
    expect(place(card()).layer).toBe('1');
    fireEvent.click(undoButton());
    expect(place(card())).toEqual(AT_REST);
  });

  it('says so and writes nothing when the card is already at the end', async () => {
    await selectCard();

    fireEvent.click(button('Enviar para o fundo'));
    fireEvent.click(button('Enviar para trás'));

    expect(announced()).toBe('O item 1 já está na camada -10.');
    fireEvent.click(undoButton());
    expect(place(card())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('keeps the position when the layer changes', async () => {
    await selectCard();
    drag(card(), [500, 150], [530, 170]);

    fireEvent.click(button('Trazer para frente'));

    expect(place(card())).toEqual({ moved: true, x: '30', y: '20', layer: '1' });
  });

  it('resets the position and the layer in one undo step and takes the focus back to the bar', async () => {
    await selectCard();
    drag(card(), [500, 150], [530, 170]);
    fireEvent.click(button('Trazer para frente'));

    fireEvent.click(button('Redefinir posição'));

    expect(place(card())).toEqual(AT_REST);
    expect(announced()).toBe('O item 1 voltou ao lugar.');
    expect(within(found(bar())).queryByRole('button', { name: 'Redefinir posição' })).toBeNull();
    expect(document.activeElement?.closest('[role="toolbar"]')).toBeTruthy();
    fireEvent.click(undoButton());
    expect(place(card())).toEqual({ moved: true, x: '30', y: '20', layer: '1' });
  });
});

describe('dragging with a finger', () => {
  const touch = { pointerType: 'touch' };

  it('leaves the page free to scroll on every card but the selected one', async () => {
    await selectCard();

    expect(card(0).style.getPropertyValue('touch-action')).toBe('none');
    expect(card(1).style.getPropertyValue('touch-action')).toBe('');
    expect(document.querySelector('[data-testid="frame"]')?.getAttribute('style')).not.toContain(
      'touch-action',
    );
  });

  it('does not start a drag on a card that is not selected yet', () => {
    open();

    expect(drag(card(), [500, 150], [560, 190], touch)).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('drags the selected card', async () => {
    await selectCard();

    expect(drag(card(), [500, 150], [530, 170], touch)).toEqual({
      moved: true,
      x: '30',
      y: '20',
      layer: '',
    });
  });

  it('drags from the handle on the bar and does not swallow the next click', async () => {
    await selectCard();
    const grip = found(found(bar()).querySelector<HTMLElement>('[data-grip]'));

    press(grip, [500, 150], touch);
    slide(grip, [530, 170], touch);
    expect(place(card())).toEqual({ moved: true, x: '30', y: '20', layer: '' });
    release(grip);

    expect(place(card())).toEqual({ moved: true, x: '30', y: '20', layer: '' });
    expect(card().hasAttribute('data-dragged')).toBe(false);
  });
});

import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { found, open } from './render-editor.tsx';

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
  x: left,
  y: top,
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  toJSON: () => ({}),
});

const SECTION = rect(0, 0, 1200, 600);
const FRAME = rect(0, 0, 1200, 4000);
const PART = rect(400, 100, 400, 80);
const ANIMATED = rect(400, 150, 400, 80);

const animating = (element: Element) =>
  typeof element.getAnimations === 'function' &&
  element.getAnimations().some((animation) => animation.effect !== null);

const canvas = () => within(screen.getByTestId('canvas'));
const heading = () => canvas().getByRole('heading', { level: 1 });
const bar = () => within(screen.getByRole('toolbar'));
const mover = () => screen.getByRole('button', { name: 'Mover: Título' });
const resetButton = () => screen.queryByRole('button', { name: 'Voltar ao lugar' });
const undoButton = () => screen.getByRole('button', { name: 'Desfazer' });
const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;
const position = (element: HTMLElement) => ({
  moved: element.hasAttribute('data-moved'),
  x: element.style.getPropertyValue('--mb-dx'),
  y: element.style.getPropertyValue('--mb-dy'),
});
const AT_REST = { moved: false, x: '', y: '' };

async function pickTitle() {
  const user = open();
  await user.click(heading());
  return user;
}

function drag(from: [number, number], to: [number, number], end = 'pointerUp') {
  const button = mover();
  fireEvent.pointerDown(button, { button: 0, pointerId: 7, clientX: from[0], clientY: from[1] });
  fireEvent.pointerMove(button, { pointerId: 7, clientX: to[0], clientY: to[1] });
  const during = position(heading());
  if (end === 'pointerUp') {
    fireEvent.pointerUp(button, { pointerId: 7 });
    fireEvent.lostPointerCapture(button, { pointerId: 7 });
    fireEvent.click(button);
  } else {
    fireEvent.pointerCancel(button, { pointerId: 7 });
  }
  return during;
}

let errors: MockInstance;

beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.matches('section.mb-section')) return SECTION;
    if (this.matches('[data-testid="frame"]')) return FRAME;
    return animating(this) ? ANIMATED : PART;
  });
});

afterEach(() => {
  cleanup();
  expect(errors).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe('the move control on the part bar', () => {
  it('sits between Animar and the remove button, like the mockup, with its hint', async () => {
    await pickTitle();

    const names = bar()
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(['Editar', 'Animar', 'Mover: Título', 'Tirar da página: Título']);
    expect(mover().textContent).toBe('✥ Mover');
    expect(mover().getAttribute('title')).toBe('Segure e arraste');
    expect(mover().getAttribute('aria-pressed')).toBe('false');
    expect(resetButton()).toBeNull();
  });

  it('is offered on the buttons row of the hero and on the heading of other sections only', async () => {
    const user = open();

    await user.click(found(document.querySelector('[data-field="cta"] a')));
    expect(screen.getByRole('button', { name: /^Mover: / })).toBeTruthy();
    await user.click(found(document.querySelector('[data-type="benefits"] .mb-title')));
    expect(screen.getByRole('button', { name: /^Mover: / })).toBeTruthy();
    await user.click(found(document.querySelector('[data-type="cta"] [data-field="button"] a')));
    expect(screen.getByRole('toolbar')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Mover: / })).toBeNull();
  });
});

describe('dragging a part', () => {
  it('follows the pointer on the page only, and stores the place once on release', async () => {
    await pickTitle();

    const during = drag([100, 100], [125, 113]);

    expect(during).toEqual({ moved: true, x: '24', y: '12' });
    expect(position(heading())).toEqual({ moved: true, x: '24', y: '12' });
    expect(announced()).toBe('Título mudou de lugar.');
    expect(resetButton()).toBeTruthy();
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('writes nothing to the history while the pointer is still moving', async () => {
    await pickTitle();
    const button = mover();

    fireEvent.pointerDown(button, { button: 0, pointerId: 7, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 7, clientX: 40, clientY: 0 });

    expect(position(heading())).toEqual({ moved: true, x: '40', y: '0' });
    expect(undoButton()).toHaveProperty('disabled', true);
    fireEvent.pointerUp(button, { pointerId: 7 });
    expect(undoButton()).toHaveProperty('disabled', false);
  });

  it('stops at the edges of the section', async () => {
    await pickTitle();

    drag([0, 0], [5000, -5000]);

    expect(position(heading())).toEqual({ moved: true, x: '60', y: '-100' });
  });

  it('measures the part without the transform of a running animation, and restores it', async () => {
    await pickTitle();
    const effect = {};
    const animation = { effect };
    Object.assign(heading(), { getAnimations: () => [animation] });

    drag([0, 0], [0, -5000]);

    expect(position(heading())).toEqual({ moved: true, x: '0', y: '-100' });
    expect(animation.effect).toBe(effect);
  });

  it('snaps back to the original place when released within 10 px of it', async () => {
    await pickTitle();

    drag([0, 0], [9, -8]);

    expect(position(heading())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('puts the part back when the pointer is cancelled', async () => {
    await pickTitle();

    const during = drag([0, 0], [60, 60], 'pointerCancel');

    expect(during.moved).toBe(true);
    expect(position(heading())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('ignores a press that does not travel, other buttons and other pointers', async () => {
    await pickTitle();
    const button = mover();

    fireEvent.pointerDown(button, { button: 2, pointerId: 7, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 7, clientX: 80, clientY: 0 });
    fireEvent.pointerDown(button, { button: 0, pointerId: 7, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 8, clientX: 80, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 7, clientX: 2, clientY: 1 });
    fireEvent.pointerUp(button, { pointerId: 7 });

    expect(position(heading())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('cancels with Esc in the middle of a drag', async () => {
    await pickTitle();
    const button = mover();
    fireEvent.pointerDown(button, { button: 0, pointerId: 7, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 7, clientX: 80, clientY: 0 });

    fireEvent.keyDown(button, { key: 'Escape' });
    fireEvent.pointerUp(button, { pointerId: 7 });
    fireEvent.click(button);

    expect(position(heading())).toEqual(AT_REST);
    expect(screen.getByRole('toolbar')).toBeTruthy();
    expect(mover().getAttribute('aria-pressed')).toBe('false');
    expect(announced()).toBe('Movimento cancelado: Título.');
  });

  it('ends without storing when the pointer capture is lost, and ignores the click after it', async () => {
    await pickTitle();
    const button = mover();
    fireEvent.pointerDown(button, { button: 0, pointerId: 7, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 7, clientX: 80, clientY: 0 });

    fireEvent.lostPointerCapture(button, { pointerId: 7 });
    fireEvent.click(button);

    expect(position(heading())).toEqual(AT_REST);
    expect(mover().getAttribute('aria-pressed')).toBe('false');
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('ignores the click after a drag cancelled from outside while the button is held', async () => {
    await pickTitle();
    drag([0, 0], [40, 40]);
    const button = mover();
    fireEvent.pointerDown(button, { button: 0, pointerId: 7, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { pointerId: 7, clientX: -20, clientY: 0 });

    fireEvent.click(undoButton());
    fireEvent.pointerUp(button, { pointerId: 7 });
    fireEvent.click(mover());

    expect(position(heading())).toEqual(AT_REST);
    expect(mover().getAttribute('aria-pressed')).toBe('false');
  });
});

describe('moving with the keyboard', () => {
  it('enters move mode from the bar, moves with the arrows and commits one step with Enter', async () => {
    const user = await pickTitle();
    mover().focus();

    await user.keyboard('{Enter}');
    expect(mover().getAttribute('aria-pressed')).toBe('true');
    expect(announced()).toBe(
      'Movendo Título. Setas movem, Shift com setas move mais longe, Enter confirma, Esc cancela.',
    );
    await user.keyboard('{ArrowRight}{ArrowRight}{Shift>}{ArrowDown}{/Shift}');
    expect(position(heading())).toEqual({ moved: true, x: '8', y: '40' });
    expect(announced()).toBe('Horizontal 8 px, vertical 40 px, em medidas do computador');
    expect(document.activeElement).toBe(mover());
    expect(undoButton()).toHaveProperty('disabled', true);
    await user.keyboard('{Enter}');

    expect(mover().getAttribute('aria-pressed')).toBe('false');
    expect(announced()).toBe('Título mudou de lugar.');
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('cancels with Esc, keeps the part selected and leaves no history', async () => {
    const user = await pickTitle();
    mover().focus();

    await user.keyboard('{Enter}{ArrowLeft}{ArrowUp}{Escape}');

    expect(position(heading())).toEqual(AT_REST);
    expect(screen.getByRole('toolbar')).toBeTruthy();
    expect(document.activeElement).toBe(mover());
    expect(undoButton()).toHaveProperty('disabled', true);
    expect(announced()).toBe('Movimento cancelado: Título.');
  });

  it('says nothing about cancelling when move mode ends without a change', async () => {
    const user = await pickTitle();
    mover().focus();

    await user.keyboard('{Enter}{Enter}');

    expect(mover().getAttribute('aria-pressed')).toBe('false');
    expect(announced()).not.toContain('cancelado');
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('commits when the focus leaves the control', async () => {
    const user = await pickTitle();
    mover().focus();

    await user.keyboard('{Enter}{ArrowDown}');
    await user.tab();

    expect(position(heading())).toEqual({ moved: true, x: '0', y: '4' });
    expect(undoButton()).toHaveProperty('disabled', false);
  });

  it('keeps the toolbar arrows for moving between buttons outside move mode', async () => {
    const user = await pickTitle();
    mover().focus();

    await user.keyboard('{ArrowRight}');

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Tirar da página: Título' }),
    );
    expect(position(heading())).toEqual(AT_REST);
  });
});

describe('back to the default place', () => {
  it('shows only after a move, resets in one undo step and keeps the focus on the bar', async () => {
    const user = await pickTitle();
    drag([0, 0], [40, 40]);

    await user.click(found(resetButton()));

    expect(position(heading())).toEqual(AT_REST);
    expect(resetButton()).toBeNull();
    expect(document.activeElement).toBe(mover());
    expect(announced()).toBe('Título voltou ao lugar.');
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual({ moved: true, x: '40', y: '40' });
  });
});

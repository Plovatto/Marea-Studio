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
const SAID = (x: number, y: number) =>
  `Horizontal ${String(x)} px, vertical ${String(y)} px, em medidas do computador`;
const group = () => screen.queryByRole('group', { name: 'Posição: Título' });
const place = () => within(found(group()));
const arrow = (name: string) => place().getByRole('button', { name });
const axis = (name: string) => place().getByRole<HTMLInputElement>('spinbutton', { name });
const placeReset = () => screen.queryByRole('button', { name: 'Voltar ao lugar: Título' });

async function pickTitle() {
  const user = open();
  await user.click(heading());
  return user;
}

function undoBack(...steps: ReturnType<typeof position>[]) {
  for (const step of steps) {
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual(step);
  }
  expect(undoButton()).toHaveProperty('disabled', true);
}

async function holdRight(presses: number) {
  await pickTitle();
  const title = heading();
  for (let press = 0; press < presses; press += 1) {
    fireEvent.keyDown(title, { key: 'ArrowRight', repeat: press > 0 });
  }
  return title;
}

async function typeX(text: string) {
  const user = await pickTitle();
  const x = axis('Horizontal (px)');
  await user.clear(x);
  await user.type(x, text);
  return { user, x };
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

describe('placing a part with single clicks in the panel', () => {
  it('shows the controls only for a movable part of the selected section', async () => {
    const user = open();
    expect(group()).toBeNull();

    await user.click(heading());

    const names = place()
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(['Para a esquerda', 'Para cima', 'Para baixo', 'Para a direita']);
    expect([axis('Horizontal (px)').value, axis('Vertical (px)').value]).toEqual(['0', '0']);
    const hint = document.getElementById(
      arrow('Para baixo').getAttribute('aria-describedby') ?? '',
    );
    expect(hint?.textContent).toBe(
      'Cada clique move 4 px; com Shift, 40 px. Medidas do computador.',
    );
    for (const name of ['Horizontal (px)', 'Vertical (px)']) {
      expect(axis(name).getAttribute('aria-describedby')?.split(' ')).toContain(hint?.id);
      expect(axis(name).hasAttribute('inputmode')).toBe(false);
    }
    expect(placeReset()).toBeNull();
    await user.click(found(document.querySelector('[data-type="cta"] [data-field="button"] a')));
    expect(screen.queryByRole('group', { name: /^Posição: / })).toBeNull();
  });

  it('moves 4 px per click and 40 px with Shift, one undo step and one announcement each', async () => {
    await pickTitle();

    fireEvent.click(arrow('Para a direita'));
    expect(position(heading())).toEqual({ moved: true, x: '4', y: '0' });
    expect(announced()).toBe(SAID(4, 0));
    fireEvent.click(arrow('Para baixo'), { shiftKey: true });
    expect(position(heading())).toEqual({ moved: true, x: '4', y: '40' });
    expect(axis('Vertical (px)').value).toBe('40');
    fireEvent.click(arrow('Para a esquerda'));
    fireEvent.click(arrow('Para cima'));
    expect(position(heading())).toEqual({ moved: true, x: '0', y: '36' });
    expect(announced()).toBe(SAID(0, 36));

    undoBack(
      { moved: true, x: '0', y: '40' },
      { moved: true, x: '4', y: '40' },
      { moved: true, x: '4', y: '0' },
      AT_REST,
    );
  });

  it('keeps an out-of-range number in the field while typing and applies the limit on leaving', async () => {
    const { user, x } = await typeX('5000');
    expect(position(heading())).toEqual(AT_REST);
    expect(x.value).toBe('5000');
    await user.tab();
    fireEvent.click(arrow('Para a direita'));
    const y = axis('Vertical (px)');
    await user.clear(y);
    await user.type(y, '-5000');
    await user.tab();

    expect(position(heading())).toEqual({ moved: true, x: '60', y: '-100' });
    expect([x.value, y.value]).toEqual(['60', '-100']);
    expect(announced()).toBe(SAID(60, -100));
    undoBack({ moved: true, x: '60', y: '0' }, AT_REST);
  });

  it('applies a typed number when the field is left or Enter is pressed, one undo step each', async () => {
    const { user } = await typeX('-24');
    expect(position(heading())).toEqual(AT_REST);
    expect(announced()).toBe('Selecionado: Título.');
    await user.tab();

    expect(document.activeElement).toBe(axis('Vertical (px)'));
    expect(position(heading())).toEqual({ moved: true, x: '-24', y: '0' });
    expect(announced()).toBe(SAID(-24, 0));
    await user.type(axis('Vertical (px)'), '{Backspace}12{Enter}');
    expect(position(heading())).toEqual({ moved: true, x: '-24', y: '12' });
    expect(announced()).toBe(SAID(-24, 12));
    undoBack({ moved: true, x: '-24', y: '0' }, AT_REST);
  });

  it('ignores a number with decimals and shows the stored value again', async () => {
    const { user, x } = await typeX('2.5');
    expect(x.value).toBe('2.5');
    await user.tab();

    expect(position(heading())).toEqual(AT_REST);
    expect(x.value).toBe('0');
    expect(announced()).toBe('Selecionado: Título.');
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('resets from the panel in one undo step, keeping the focus in the panel', async () => {
    const user = await pickTitle();
    fireEvent.click(arrow('Para a direita'));

    await user.click(found(placeReset()));

    expect(position(heading())).toEqual(AT_REST);
    expect(placeReset()).toBeNull();
    expect(document.activeElement).toBe(axis('Horizontal (px)'));
    expect(announced()).toBe('Título voltou ao lugar.');
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual({ moved: true, x: '4', y: '0' });
  });

  it('uses the same limits as dragging on the tablet view', async () => {
    const user = open();
    await user.click(screen.getByRole('radio', { name: 'Tablet' }));
    await user.click(heading());
    drag([0, 0], [5000, 0]);
    const dragged = position(heading()).x;
    fireEvent.click(found(resetButton()));
    const x = axis('Horizontal (px)');

    await user.clear(x);
    await user.type(x, '5000');
    await user.tab();

    expect(Number(dragged)).toBeGreaterThan(0);
    expect(Number(dragged)).toBeLessThan(60);
    expect(position(heading()).x).toBe(dragged);
  });
});

describe('nudging the focused part with the arrow keys', () => {
  it('moves the part, keeps a held key as one undo step and announces once on release', async () => {
    const title = await holdRight(3);
    expect(position(heading())).toEqual({ moved: true, x: '12', y: '0' });
    expect(announced()).toBe('Selecionado: Título.');
    fireEvent.keyUp(title, { key: 'ArrowRight' });

    expect(announced()).toBe(SAID(12, 0));
    expect(axis('Horizontal (px)').value).toBe('12');
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual(AT_REST);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('closes a held key when the focus leaves the page before the key is released', async () => {
    const title = await holdRight(2);
    fireEvent.focusOut(title);
    expect(announced()).toBe(SAID(8, 0));
    fireEvent.keyDown(title, { key: 'ArrowDown', repeat: true });
    fireEvent.keyUp(document.body, { key: 'ArrowDown' });

    expect(position(heading())).toEqual({ moved: true, x: '8', y: '4' });
    undoBack({ moved: true, x: '8', y: '0' }, AT_REST);
  });

  it('makes each press its own undo step, goes 40 px with Shift and leaves other keys alone', async () => {
    await pickTitle();
    const title = heading();

    fireEvent.keyDown(title, { key: 'ArrowLeft' });
    fireEvent.keyUp(title, { key: 'ArrowLeft' });
    fireEvent.keyDown(title, { key: 'ArrowDown', shiftKey: true });
    fireEvent.keyUp(title, { key: 'ArrowDown' });
    fireEvent.keyDown(title, { key: 'ArrowDown', ctrlKey: true });
    fireEvent.keyDown(title, { key: 'ArrowUp', metaKey: true });
    fireEvent.keyDown(title, { key: 'a' });

    expect(position(heading())).toEqual({ moved: true, x: '-4', y: '40' });
    fireEvent.click(undoButton());
    expect(position(heading())).toEqual({ moved: true, x: '-4', y: '0' });
  });

  it('moves only the picked part of the selected section', async () => {
    const user = await pickTitle();
    const other = found(document.querySelector<HTMLElement>('[data-type="benefits"] .mb-title'));

    expect(other.tabIndex).toBe(-1);
    fireEvent.keyDown(other, { key: 'ArrowRight' });
    expect(other.hasAttribute('data-moved')).toBe(false);
    await user.click(found(document.querySelector('[data-type="cta"] [data-field="button"] a')));
    const button = found(
      document.querySelector<HTMLElement>('[data-type="cta"] [data-field="button"]'),
    );
    fireEvent.keyDown(button, { key: 'ArrowRight' });

    expect(button.hasAttribute('data-moved')).toBe(false);
    expect(undoButton()).toHaveProperty('disabled', true);
  });
});

import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSection } from '../../lib/sections.ts';
import { addSection } from './ops.ts';
import { found, lightSystem, open, site } from './render-editor.tsx';

const withBlocks = (['card_stack', 'carousel', 'card_fan'] as const).reduce(
  (current, type, index) =>
    addSection(
      current,
      createSection(type, `block${String(index).padStart(5, '0')}`, 'pt-BR'),
      null,
    ),
  site,
);

const canvas = () => within(screen.getByTestId('canvas'));
const deck = () => canvas().getByRole('region', { name: 'O que dizem por aí' });
const track = () => canvas().getByRole('region', { name: 'Destaques' });
const announcements = () =>
  Array.from(document.querySelectorAll('.mb-live'), (live) => live.textContent);
const topText = () => found(deck().querySelector('[data-depth="0"] .mb-deck-text')).textContent;

const scrollTo = vi.fn();

beforeEach(() => {
  Object.assign(window, {
    matchMedia: (query: string) => ({ matches: query.includes('reduce'), media: query }),
  });
  Object.assign(Element.prototype, { scrollTo });
});

afterEach(() => {
  cleanup();
  scrollTo.mockClear();
  Object.assign(window, { matchMedia: lightSystem });
});

describe('interactive blocks on the canvas', () => {
  it('sends the top card of the stack away with the arrow keys and announces the next one', async () => {
    const user = open({ site: withBlocks });
    expect(topText()).toBe('[Depoimento real de um cliente]');
    deck().focus();
    await user.keyboard('{ArrowRight}');
    expect(topText()).toBe('[Outro depoimento real]');
    expect(announcements()).toContain('Cartão 2 de 4');
    await user.keyboard('{ArrowLeft}');
    expect(topText()).toBe('[Mais um depoimento]');
    expect(document.activeElement).toBe(deck());
    expect(deck().querySelectorAll('[inert]')).toHaveLength(3);
  });

  it('sends the top card away after a long drag and keeps it after a short one', () => {
    open({ site: withBlocks });
    const drag = (distance: number) => {
      const card = found(deck().querySelector<HTMLElement>('[data-depth="0"]'));
      fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 0, clientY: 0 });
      fireEvent.pointerMove(card, { buttons: 1, clientX: distance, clientY: 0 });
      fireEvent.pointerUp(card, { clientX: distance, clientY: 0 });
    };
    drag(60);
    expect(topText()).toBe('[Depoimento real de um cliente]');
    drag(-140);
    expect(topText()).toBe('[Outro depoimento real]');
  });

  it('moves the carousel one card at a time with the keyboard', async () => {
    const user = open({ site: withBlocks });
    track().focus();
    await user.keyboard('{ArrowRight}');
    expect(announcements()).toContain('Cartão 2 de 5');
    await user.keyboard('{End}');
    expect(announcements()).toContain('Cartão 5 de 5');
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'auto' });
    expect(document.activeElement).toBe(track());
  });

  it('gives every carousel card a position and hides the decoration', () => {
    open({ site: withBlocks });
    const cards = within(track()).getAllByRole('group');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      '1 de 5',
      '2 de 5',
      '3 de 5',
      '4 de 5',
      '5 de 5',
    ]);
    expect(track().querySelectorAll('.mb-art[aria-hidden="true"]')).toHaveLength(5);
  });

  it('lets the card fan be reached with the keyboard', () => {
    open({ site: withBlocks });
    const fan = canvas().getByRole('list', { name: 'Leque de cartas' });
    expect(fan.tabIndex).toBe(0);
    expect(within(fan).getAllByRole('listitem')).toHaveLength(4);
  });
});

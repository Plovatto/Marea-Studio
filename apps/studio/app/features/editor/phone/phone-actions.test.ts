import { describe, expect, it, vi } from 'vitest';
import { newFree } from '../free/index.ts';
import { phoneActions, type PhoneActionsInput } from './phone-actions.ts';
import { site } from '../render-editor.tsx';

const section = site.sections[0];
if (!section) throw new Error('no section');

const noop = () => undefined;

const base: PhoneActionsInput = {
  locale: 'en',
  free: null,
  part: null,
  item: null,
  onMove: noop,
};

const labels = (input: Partial<PhoneActionsInput>) =>
  phoneActions({ ...base, ...input }).map((action) => action.label);

const freeFor = (kind: 'imagem' | 'texto' | 'forma') => ({
  element: newFree(kind, section, 'en'),
  chooseImage: noop,
  edit: () => true,
  duplicate: noop,
  remove: noop,
  layer: noop,
  onStyle: noop,
  onAnimate: noop,
});

describe('phone actions', () => {
  it('offers an image, its style, motion, move, layers, copy and removal for a picture', () => {
    expect(labels({ free: freeFor('imagem') })).toEqual([
      'Change image',
      'Style',
      'Animate',
      'Move',
      'Bring to front',
      'Send to back',
      'Duplicate',
      'Remove',
    ]);
  });

  it('adds text editing for a typed element and no image button for a shape', () => {
    expect(labels({ free: freeFor('texto') })).toContain('Edit');
    expect(labels({ free: freeFor('forma') })).not.toContain('Change image');
    expect(labels({ free: freeFor('forma') })).not.toContain('Edit');
  });

  it('keeps the removal as the only danger action of a free element', () => {
    const danger = phoneActions({ ...base, free: freeFor('forma') }).filter((a) => a.danger);
    expect(danger.map((action) => action.id)).toEqual(['remove']);
  });

  it('names the moves by what they move when a card holds a text that can move', () => {
    const part = {
      primary: { label: 'Edit', onClick: noop },
      onAnimate: noop,
      movable: true,
      moved: true,
      onReset: noop,
      onRemove: noop,
    };
    const item = { moved: true, onLayer: noop, onReset: noop };
    expect(labels({ part, item })).toEqual([
      'Edit',
      'Animate',
      'Move text',
      'Back to its place',
      'Remove from page',
      'Move card',
      'Bring forward',
      'Send backward',
      'Bring to front',
      'Send to back',
      'Reset position',
    ]);
    expect(labels({ part: { ...part, movable: false }, item })).toContain('Move');
  });

  it('starts the move of the right kind and steps the layer', () => {
    const onMove = vi.fn();
    const onLayer = vi.fn();
    const actions = phoneActions({
      ...base,
      onMove,
      item: { moved: false, onLayer, onReset: noop },
    });
    actions.find((action) => action.id === 'move-item')?.onClick();
    actions.find((action) => action.id === 'layer-front')?.onClick();
    expect(onMove).toHaveBeenCalledWith('item');
    expect(onLayer).toHaveBeenCalledWith('front');
  });

  it('has no actions when nothing is picked', () => {
    expect(phoneActions(base)).toEqual([]);
  });
});

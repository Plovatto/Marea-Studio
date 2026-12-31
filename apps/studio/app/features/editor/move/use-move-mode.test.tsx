import type { Site } from '@marea/schema';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { site } from '../render-editor.tsx';
import { createEditorStore } from '../shared/index.ts';
import { MOVE_EDIT, useMoveMode } from './use-move-mode.ts';

const shuffled = (value: Site): Site => ({ ...value, sections: [...value.sections].reverse() });
const renamed = (value: Site, name: string): Site => ({
  ...value,
  meta: { ...value.meta, title: name },
});

function setup() {
  const store = createEditorStore(site);
  const announce = vi.fn();
  const hook = renderHook(
    ({ compact }) => useMoveMode({ store, locale: 'en', announce, compact }),
    { initialProps: { compact: true } },
  );
  const change = hook.result.current.wrapChange(store.getState().change);
  const past = () => store.temporal.getState().pastStates;
  const future = () => store.temporal.getState().futureStates;
  return { store, announce, hook, change, past, future };
}

describe('move mode', () => {
  it('turns every change of the whole move into one undo step', () => {
    const { store, hook, change, past } = setup();
    const before = past().length;
    act(() => {
      hook.result.current.start('free');
    });
    act(() => {
      change((current) => renamed(current, 'one'), 'free.1.place');
      change((current) => renamed(current, 'two'));
      change((current) => shuffled(current), 'other');
    });
    expect(past()).toHaveLength(before + 1);
    expect(store.getState().editing).toBe(MOVE_EDIT);
    act(() => {
      hook.result.current.stop(true);
    });
    expect(store.getState().editing).toBeNull();
    expect(past()).toHaveLength(before + 1);
    act(() => {
      store.temporal.getState().undo();
    });
    expect(store.getState().site).toBe(site);
  });

  it('restores the site, the undo stack and the redo stack exactly on cancel', () => {
    const { store, hook, change, past, future } = setup();
    store.getState().change((current) => renamed(current, 'before'));
    store.getState().endEdit();
    store.getState().change((current) => renamed(current, 'later'));
    store.getState().endEdit();
    act(() => {
      store.temporal.getState().undo();
    });
    const entry = store.getState().site;
    const pastAtEntry = past();
    const futureAtEntry = future();
    expect(futureAtEntry).toHaveLength(1);
    act(() => {
      hook.result.current.start('item');
    });
    act(() => {
      change((current) => renamed(current, 'moved'));
      change((current) => shuffled(current));
    });
    expect(store.getState().site).not.toBe(entry);
    act(() => {
      hook.result.current.stop(false);
    });
    expect(store.getState().site).toBe(entry);
    expect(past()).toBe(pastAtEntry);
    expect(future()).toBe(futureAtEntry);
    expect(store.getState().editing).toBeNull();
    expect(store.getState().editBase).toBeNull();
  });

  it('leaves the history alone when nothing moved', () => {
    const { store, hook, past } = setup();
    const before = past();
    act(() => {
      hook.result.current.start('part');
    });
    act(() => {
      hook.result.current.stop(true);
    });
    expect(past()).toBe(before);
    expect(store.getState().site).toBe(site);
  });

  it('holds back the end of an edit while it is on and lets it through after', () => {
    const { hook } = setup();
    const action = vi.fn();
    const guarded = hook.result.current.guard(action);
    guarded();
    expect(action).toHaveBeenCalledTimes(1);
    act(() => {
      hook.result.current.start('free');
    });
    guarded();
    expect(action).toHaveBeenCalledTimes(1);
    act(() => {
      hook.result.current.stop(false);
    });
    guarded();
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('cancels on Escape and says so', () => {
    const { store, announce, hook, change } = setup();
    act(() => {
      hook.result.current.start('free');
    });
    act(() => {
      change((current) => renamed(current, 'moved'));
    });
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(hook.result.current.kind).toBeNull();
    expect(store.getState().site).toBe(site);
    expect(announce).toHaveBeenCalledWith('Move mode on.');
    expect(announce).toHaveBeenLastCalledWith('Move mode off.');
  });

  it('keeps the moved page and leaves the mode when the layout stops being a phone', () => {
    const { store, hook, change, past } = setup();
    const before = past().length;
    act(() => {
      hook.result.current.start('item');
    });
    act(() => {
      change((current) => renamed(current, 'moved'));
    });
    act(() => {
      hook.rerender({ compact: false });
    });
    expect(hook.result.current.kind).toBeNull();
    expect(store.getState().site.meta.title).toBe('moved');
    expect(past()).toHaveLength(before + 1);
    act(() => {
      store.getState().change((current) => renamed(current, 'after'));
      store.getState().endEdit();
    });
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(store.getState().site.meta.title).toBe('after');
  });

  it('does nothing when the layout changes while the mode is off', () => {
    const { announce, hook } = setup();
    act(() => {
      hook.rerender({ compact: false });
    });
    expect(announce).not.toHaveBeenCalled();
  });

  it('ignores a stop when it is off', () => {
    const { announce, hook } = setup();
    act(() => {
      hook.result.current.stop(true);
    });
    expect(announce).not.toHaveBeenCalled();
  });
});

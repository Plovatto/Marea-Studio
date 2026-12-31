import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useHeldNudge } from './use-held-nudge.ts';

const origin = { x: 10, y: 20 };

function key(
  name: string,
  init: Partial<{ shiftKey: boolean; repeat: boolean; altKey: boolean }> = {},
) {
  return {
    key: name,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    repeat: false,
    preventDefault: vi.fn(),
    ...init,
  };
}

function setup() {
  const endEdit = vi.fn();
  const report = vi.fn();
  const hook = renderHook(() => useHeldNudge<{ x: number; y: number }>({ endEdit, report }));
  return { endEdit, report, nudge: hook.result.current };
}

describe('held nudge', () => {
  it('moves one arrow step, closes the previous edit on a fresh press and reports on release', () => {
    const { endEdit, report, nudge } = setup();
    const place = vi.fn((next: { x: number; y: number }) => next);
    const event = key('ArrowRight');
    expect(nudge.press(event, origin, place)).toBe(true);
    expect(place).toHaveBeenCalledWith({ x: 14, y: 20 });
    expect(event.preventDefault).toHaveBeenCalled();
    expect(endEdit).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
    nudge.release();
    expect(endEdit).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledWith({ x: 14, y: 20 });
    nudge.release();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('does not close the edit on a repeat and uses the far step with shift', () => {
    const { endEdit, nudge } = setup();
    const place = vi.fn((next: { x: number; y: number }) => next);
    nudge.press(key('ArrowDown', { shiftKey: true, repeat: true }), origin, place);
    expect(place).toHaveBeenCalledWith({ x: 10, y: 60 });
    expect(endEdit).not.toHaveBeenCalled();
  });

  it('ignores other keys and modified arrows without touching the event', () => {
    const { endEdit, nudge } = setup();
    const place = vi.fn();
    const other = key('a');
    const modified = key('ArrowLeft', { altKey: true });
    expect(nudge.press(other, origin, place)).toBe(false);
    expect(nudge.press(modified, origin, place)).toBe(false);
    expect(other.preventDefault).not.toHaveBeenCalled();
    expect(modified.preventDefault).not.toHaveBeenCalled();
    expect(place).not.toHaveBeenCalled();
    expect(endEdit).not.toHaveBeenCalled();
  });

  it('reports nothing when the place was refused', () => {
    const { endEdit, report, nudge } = setup();
    nudge.press(key('ArrowUp'), origin, () => undefined);
    nudge.release();
    expect(report).not.toHaveBeenCalled();
    expect(endEdit).toHaveBeenCalledTimes(1);
  });
});

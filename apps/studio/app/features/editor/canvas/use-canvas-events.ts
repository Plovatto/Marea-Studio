import { CONTROL, DRAGGED } from '@marea/blocks';
import type { FocusEvent, KeyboardEvent, MouseEvent, RefObject } from 'react';
import type { FreeCanvasView } from '../free/index.ts';
import {
  closestPart,
  partKind,
  partTab,
  readPart,
  samePart,
  type ItemMove,
  type PartMoveState,
  type PartRef,
} from '../move/index.ts';
import { NAV_ID } from '../nav/index.ts';
import type { CanvasTabs } from './canvas-tabs.ts';
import type { usePartActions } from './use-part-actions.ts';

type PartActions = ReturnType<typeof usePartActions>;

interface CanvasEventsOptions extends Pick<CanvasTabs, 'onSelect' | 'onTab'> {
  frame: RefObject<HTMLDivElement | null>;
  selectedId: string | null;
  part: PartRef | null;
  setPicked: (ref: PartRef | null) => void;
  pointer: RefObject<boolean>;
  quiet: RefObject<boolean>;
  items: ItemMove;
  freeCanvas: FreeCanvasView;
  moving: PartMoveState;
  actions: PartActions;
  intercept: (event: MouseEvent) => boolean;
}

export function useCanvasEvents({
  frame,
  selectedId,
  onSelect,
  onTab,
  part,
  setPicked,
  pointer,
  quiet,
  items,
  freeCanvas,
  moving,
  actions,
  intercept,
}: Readonly<CanvasEventsOptions>) {
  const { takeFocus, focusPart, choose, startEdit, remove } = actions;

  const act = (ref: PartRef) => {
    if (partKind(ref) === 'text') startEdit(ref);
    else onTab(ref.sectionId, partTab(ref));
  };

  const pickPart = (ref: PartRef, id: string | null) => {
    if (id !== selectedId) onSelect(id);
    if (!samePart(ref, part)) {
      takeFocus.current = true;
      choose(ref);
    } else if (partKind(ref) === 'text') {
      startEdit(ref);
    } else {
      onSelect(null);
    }
  };

  const onClickCapture = (event: MouseEvent) => {
    pointer.current = false;
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]') || target.closest(CONTROL)) return;
    if (intercept(event)) return;
    const dragged = target.closest<HTMLElement>(DRAGGED);
    if (dragged) {
      delete dragged.dataset.dragged;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    const under = items.at(target);
    if (!under) items.pick(null);
    if (freeCanvas.click(target)) return;
    const sectionElement = target.closest('section.mb-section');
    const id = sectionElement?.id ?? (target.closest('header.mb-header') ? NAV_ID : null);
    const element = sectionElement ? closestPart(target) : null;
    const ref = element ? readPart(element) : undefined;
    if (ref) {
      pickPart(ref, id);
      return;
    }
    if (under && id !== selectedId) items.pick(under, false, true);
    if (part && id === selectedId) {
      setPicked(null);
      return;
    }
    onSelect(id === selectedId ? null : id);
  };

  const onDoubleClick = (event: MouseEvent) => {
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]') || !target.closest('section.mb-section')) return;
    if (freeCanvas.doubleClick(target)) return;
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (ref) startEdit(ref);
  };

  const focusBar = () => {
    frame.current?.querySelector<HTMLElement>('[role="toolbar"] button[tabindex="0"]')?.focus();
  };

  const reachBar = (target: Element) => {
    if (items.at(target)) {
      items.openBar(target);
      items.focusBar();
      return true;
    }
    if (!part) return false;
    focusBar();
    return true;
  };

  const pressDelete = (ref: PartRef) => {
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    if (ref.sectionId !== selectedId || !samePart(ref, part)) choose(ref);
    else remove(ref);
  };

  const release = (target: Element, current: PartRef) => {
    if (target.closest('[role="toolbar"]')) focusPart(current);
    else setPicked(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    pointer.current = false;
    if (freeCanvas.keyDown(event)) return;
    const target = event.target as Element;
    if (event.key === 'Escape' && items.escape()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key === 'Escape' && items.active) items.pick(null);
    if (event.key === 'F10' && event.altKey && reachBar(target)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape' && part) {
      event.preventDefault();
      event.stopPropagation();
      release(target, part);
      return;
    }
    if (target.closest('[data-edit-ui]')) return;
    if (items.keyDown(event, target)) return;
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (!ref || moving.nudge.onKeyDown(event, ref)) return;
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      act(ref);
    } else if (event.key === 'Delete') {
      event.preventDefault();
      pressDelete(ref);
    }
  };

  const onFocusCapture = (event: FocusEvent) => {
    if (quiet.current) return;
    if (freeCanvas.focus(event.target, pointer.current)) return;
    const element = pointer.current ? null : closestPart(event.target);
    const ref = element ? readPart(element) : undefined;
    if (!ref || samePart(ref, part)) return;
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    choose(ref);
    if (ref.itemId !== undefined) items.hint({ sectionId: ref.sectionId, itemId: ref.itemId });
  };

  return { onClickCapture, onDoubleClick, onKeyDown, onFocusCapture };
}

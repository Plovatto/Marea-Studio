import { createTranslator, itemMove, type Locale } from '@marea/i18n';
import { LIMITS, type Offset, type Site } from '@marea/schema';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { setItemOffset, useLatest } from '../shared/index.ts';
import {
  atLimit,
  findItem,
  itemSelector,
  itemUnder,
  sameItem,
  sectionOf,
  storedOffset,
  type ActiveItem,
  type ItemRef,
} from './item-move.ts';
import { ItemControls } from './item-controls.tsx';
import { sameOffset } from './part-move.ts';
import type { Change } from './part-place.ts';
import { useItemBurst } from './use-item-burst.ts';
import { activeKeyOf, useItemFits } from './use-item-fits.ts';
import { useItemHover } from './use-item-hover.ts';
import { useItemSession, type Session } from './use-item-session.ts';
import { useItemActions } from './use-item-actions.ts';
import { usePartBox } from './use-part-box.ts';

const t = createTranslator(itemMove);

const TOUCH_ACTION = 'touch-action';

interface ItemMoveOptions {
  frame: RefObject<HTMLElement | null>;
  width: number;
  site: Site;
  selectedId: string | null;
  layout: string;
  typing: boolean;
  locale: Locale;
  announce: (message: string) => void;
  change: Change;
  endEdit: () => void;
  cancelEdit: () => void;
  onSelect: (id: string) => void;
  onAdopt: (ref: ItemRef) => void;
  compact: boolean;
  moving: boolean;
}

function phoneItems(
  compact: boolean,
  moving: boolean,
  visible: ActiveItem | undefined,
  active: ActiveItem | undefined,
) {
  const shown = compact && !moving ? undefined : visible;
  return { shown, target: shown ?? (compact ? active : undefined) };
}

export function useItemMove({
  frame,
  width,
  site,
  selectedId,
  layout,
  typing,
  locale,
  announce,
  change,
  endEdit,
  cancelEdit,
  onSelect,
  onAdopt,
  compact,
  moving,
}: ItemMoveOptions) {
  const [picked, setPicked] = useState<ItemRef | null>(null);
  const [engaged, setEngaged] = useState(false);
  const session = useRef<Session | null>(null);
  const focusNext = useRef(false);
  const fits = useItemFits();
  const hovering = useItemHover({ site, selectedId, typing, session });

  const active: ActiveItem | undefined =
    sectionOf(picked) === selectedId ? findItem(site, picked) : undefined;
  const stored = active ? storedOffset(active.section, active.itemId) : null;
  const moved = active ? Object.hasOwn(active.section.offsets, active.itemId) : false;
  const visible = hovering.hover ?? (engaged || moved ? active : undefined);
  const { shown, target } = phoneItems(compact, moving, visible, active);
  const shownKey = shown ? activeKeyOf(shown) : '';
  const activeKey = active ? activeKeyOf(active) : '';
  const shownSelector = shown ? itemSelector(shown) : null;
  const box = usePartBox(frame, shownSelector, width, layout);

  useEffect(() => {
    setPicked((current) => (current && current.sectionId !== selectedId ? null : current));
    if (selectedId === null) focusNext.current = false;
  }, [selectedId]);

  useEffect(() => {
    const element = shownSelector ? frame.current?.querySelector<HTMLElement>(shownSelector) : null;
    if (!element) return undefined;
    element.style.setProperty(TOUCH_ACTION, 'none');
    return () => {
      element.style.removeProperty(TOUCH_ACTION);
    };
  }, [frame, shownSelector, layout, shownKey]);

  useEffect(() => {
    if (!focusNext.current || !active) return;
    focusNext.current = false;
    const element = frame.current?.querySelector<HTMLElement>(itemSelector(active));
    if (!element) return;
    element.tabIndex = -1;
    element.focus({ preventScroll: true });
  }, [frame, active, activeKey]);

  const commit = (item: ActiveItem, offset: Offset, editing?: string) => {
    if (atLimit(item.section, item.itemId)) {
      announce(t(locale, 'limit', { max: LIMITS.positioned }));
      return false;
    }
    return change(
      (current) => setItemOffset(current, item.sectionId, item.itemId, offset),
      editing,
    );
  };

  const adopt = (ref: ItemRef) => {
    setPicked(ref);
    setEngaged(true);
    onAdopt(ref);
  };

  const stepping = useItemBurst({
    frame,
    site,
    typing,
    locale,
    announce,
    endEdit,
    cancelEdit,
    active,
    stored,
    fits,
    commit,
    adopt,
  });
  const { burst, dropBurst, closeBurst } = stepping;

  const dragSession = useItemSession({
    frame,
    width,
    site,
    selectedId,
    locale,
    announce,
    typing,
    compact,
    onSelect,
    shown,
    session,
    fits,
    commit,
    adopt,
    closeBurst,
  });

  const reconcile = useLatest(() => {
    dragSession.sync(active, stored);
    const open = burst.current;
    if (open && (!stored || !sameOffset(open.last, stored))) {
      dropBurst();
      endEdit();
    }
  });

  useEffect(() => {
    reconcile.current();
  }, [stored?.x, stored?.y, stored?.layer, activeKey, reconcile]);

  const dispose = useLatest(() => {
    dropBurst();
    dragSession.dispose();
    hovering.stop();
  });

  useEffect(
    () => () => {
      dispose.current();
    },
    [dispose],
  );

  const pick = (ref: ItemRef | null, silent = true, engage = false) => {
    if (engage && ref) focusNext.current = true;
    if (sameItem(ref, picked)) {
      if (engage) setEngaged(true);
      return;
    }
    setPicked(ref);
    setEngaged(engage);
    const found = ref ? findItem(site, ref) : undefined;
    if (!silent && found) announce(t(locale, 'selected', { position: found.index + 1 }));
  };

  const hint = (ref: ItemRef) => {
    const found = findItem(site, ref);
    if (found) announce(t(locale, 'selected', { position: found.index + 1 }));
  };

  const escape = () => {
    if (session.current) {
      dragSession.finish(false);
      return true;
    }
    if (!burst.current) return false;
    const position = active ? active.index + 1 : 0;
    closeBurst(true);
    announce(t(locale, 'cancelled', { position }));
    return true;
  };

  const openBar = (element: Element) => {
    const ref = itemUnder(site, element);
    if (!ref) return false;
    flushSync(() => {
      adopt(ref);
    });
    return true;
  };

  const { layer, focusBar, reset } = useItemActions({
    frame,
    locale,
    target,
    announce,
    change,
    commit,
    closeBurst,
    adopt,
  });

  const overlay = (
    <ItemControls
      store={dragSession.guideStore}
      shown={shown}
      box={box}
      locale={locale}
      width={width}
      typing={typing}
      compact={compact}
      moving={moving}
      dragging={dragSession.dragging}
      onGrab={dragSession.grab}
      onLayer={layer}
      onReset={reset}
    />
  );

  return {
    active,
    target,
    targetMoved: target ? Object.hasOwn(target.section.offsets, target.itemId) : false,
    barShown: shown !== undefined,
    layer,
    reset,
    nudgeBy: stepping.nudgeBy,
    overlay,
    handlers: { ...dragSession.handlers, ...hovering.handlers },
    pick,
    hint,
    openBar,
    focusBar,
    at: (element: Element) => itemUnder(site, element),
    keyDown: stepping.keyDown,
    escape,
    blur: () => {
      closeBurst(false);
    },
  };
}

export type ItemMove = ReturnType<typeof useItemMove>;

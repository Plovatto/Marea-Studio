import type { Site } from '@marea/schema';
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { findItem, itemUnder, sameItem, sectionOf, type ItemRef } from './item-move.ts';
import type { Session } from './use-item-session.ts';

const HOVER_GRACE_MS = 300;

interface ItemHoverOptions {
  site: Site;
  selectedId: string | null;
  typing: boolean;
  session: RefObject<Session | null>;
}

export function useItemHover({ site, selectedId, typing, session }: Readonly<ItemHoverOptions>) {
  const [hovered, setHovered] = useState<ItemRef | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    setHovered((current) => (current && current.sectionId !== selectedId ? null : current));
  }, [selectedId]);

  const hover = sectionOf(hovered) === selectedId && hovered ? findItem(site, hovered) : undefined;

  const handlers = {
    onPointerOver: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch' || typing || session.current) return;
      const target = event.target as Element;
      if (target.closest('[data-edit-ui]')) {
        window.clearTimeout(timer.current);
        return;
      }
      const ref = itemUnder(site, target);
      window.clearTimeout(timer.current);
      if (sectionOf(ref ?? null) === selectedId && ref) {
        if (!sameItem(ref, hovered)) setHovered(ref);
        return;
      }
      timer.current = window.setTimeout(() => {
        setHovered(null);
      }, HOVER_GRACE_MS);
    },
    onPointerLeave: () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setHovered(null);
      }, HOVER_GRACE_MS);
    },
  };

  const stop = () => {
    window.clearTimeout(timer.current);
  };

  return { hover, handlers, stop };
}

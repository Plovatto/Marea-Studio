import { createTranslator, studio, type Locale } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { useState, type DragEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { clamp, measureBox, type Box, type Change } from '../move/index.ts';
import { FREE_DRAG_TYPE, isFreeKind } from './free-catalog.tsx';
import type { FreeRef, FreeSpot } from './free-ops.ts';
import { spotAt } from './free-place.ts';
import type { FreeHandlers } from './free-handlers.ts';
import { placeFree } from './use-free-edit.ts';

const t = createTranslator(studio);

const DROP_SHIFT = 80;
const DROP_LIFT = 30;
const DROP_MAX_X = 900;
const DROP_EDIT = 'free.drop';

interface FreeDropOptions {
  frame: RefObject<HTMLElement | null>;
  width: number;
  free: FreeHandlers;
  change: Change;
  endEdit: () => void;
}

const sectionUnder = (event: DragEvent) =>
  (event.target as Element).closest<HTMLElement>('section.mb-section');

const carries = (event: DragEvent) =>
  event.dataTransfer.types.includes(FREE_DRAG_TYPE) || event.dataTransfer.types.includes('Files');

export function DropHint({ locale, box }: Readonly<{ locale: Locale; box: Box }>) {
  return (
    <div
      aria-hidden="true"
      data-edit-ui
      style={{
        left: box.left + 8,
        top: box.top + 8,
        width: box.width - 16,
        height: box.height - 16,
      }}
      className="pointer-events-none absolute z-[9] grid place-items-center rounded-[14px] border-2 border-dashed border-[#0e6e78] bg-[rgba(14,110,120,0.08)] font-[Inter,sans-serif] text-[15px] font-semibold text-[#0e6e78]"
    >
      {t(locale, 'freeDropHere')}
    </div>
  );
}

export function useFreeDrop({ frame, width, free, change, endEdit }: Readonly<FreeDropOptions>) {
  const [drop, setDrop] = useState<{ id: string; box: Box } | null>(null);

  const dropSpot = (event: DragEvent, section: HTMLElement, host: HTMLElement): FreeSpot => {
    const rect = section.getBoundingClientRect();
    const zoom = host.getBoundingClientRect().width / width || 1;
    const across = rect.width > 0 ? ((event.clientX - rect.left) / rect.width) * LIMITS.freeX : 0;
    return {
      x: clamp(Math.round(across - DROP_SHIFT), 0, DROP_MAX_X),
      y: clamp(Math.round((event.clientY - rect.top) / zoom - DROP_LIFT), 0, LIMITS.freeY),
    };
  };

  const settle = (host: HTMLElement, refs: readonly FreeRef[]) => {
    const drawnWidth = Number.parseFloat(host.style.width) || width;
    for (const ref of refs) {
      placeFree(
        { host, width: drawnWidth, change },
        ref,
        (drawn) => spotAt(drawn, drawn.left, drawn.top),
        DROP_EDIT,
      );
    }
    endEdit();
  };

  const dropPhotos = async (files: readonly File[], sectionId: string, spot: FreeSpot) => {
    const placed = await free.addPhotos(files, sectionId, spot, DROP_EDIT);
    const host = frame.current;
    if (host) settle(host, placed);
  };

  const handlers = {
    onDragOver: (event: DragEvent) => {
      const section = sectionUnder(event);
      const host = frame.current;
      if (!carries(event)) return;
      event.preventDefault();
      if (!section || !host) {
        event.dataTransfer.dropEffect = 'none';
        return;
      }
      event.dataTransfer.dropEffect = 'copy';
      if (drop?.id !== section.id)
        setDrop({ id: section.id, box: measureBox(host, section, width) });
    },
    onDragLeave: (event: DragEvent) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !(event.currentTarget as Node).contains(next)) setDrop(null);
    },
    onDrop: (event: DragEvent) => {
      const section = sectionUnder(event);
      const host = frame.current;
      setDrop(null);
      if (!section || !host) return;
      const files = Array.from(event.dataTransfer.files);
      const kind = event.dataTransfer.getData(FREE_DRAG_TYPE);
      if (files.length > 0) {
        event.preventDefault();
        void dropPhotos(files, section.id, dropSpot(event, section, host));
        return;
      }
      if (!isFreeKind(kind)) return;
      event.preventDefault();
      const added = flushSync(() =>
        free.add(kind, section.id, dropSpot(event, section, host), DROP_EDIT),
      );
      settle(host, added ? [added] : []);
    },
  };

  return { drop: drop?.box ?? null, handlers };
}

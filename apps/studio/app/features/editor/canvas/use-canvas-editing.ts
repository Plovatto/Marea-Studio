import { renderSite, type EditorView } from '@marea/blocks';
import type { Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { useId, useMemo, type CSSProperties, type RefObject } from 'react';
import { animationPartOf, partsOf } from '../appearance/index.ts';
import { useFreeCanvas, type FreeHandlers } from '../free/index.ts';
import {
  activePart,
  gestureOf,
  itemPosition,
  partKind,
  partName,
  partRule,
  partSelector,
  partText,
  useItemMove,
  usePartBox,
  usePartMove,
  usePhoneEditing,
  type Change,
  type ItemRef,
  type PartRef,
} from '../move/index.ts';

interface CanvasEditingOptions {
  locale: Locale;
  site: Site;
  frame: RefObject<HTMLDivElement | null>;
  frameWidth: number;
  zoom: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  picked: PartRef | null;
  setPicked: (ref: PartRef | null) => void;
  look: CSSProperties | null;
  free: FreeHandlers;
  change: Change;
  endEdit: () => void;
  cancelEdit: () => void;
  announce: (message: string) => void;
  compact: boolean;
}

export function useCanvasEditing({
  locale,
  site,
  frame,
  frameWidth,
  zoom,
  selectedId,
  onSelect,
  picked,
  setPicked,
  look,
  free,
  change,
  endEdit,
  cancelEdit,
  announce,
  compact,
}: Readonly<CanvasEditingOptions>) {
  const section = site.sections.find((entry) => entry.id === selectedId);
  const part = activePart(picked, section);
  const editing = part !== null && look !== null;
  const text = part ? partText(site, part) : undefined;
  const rule = part ? partRule(site, part) : undefined;
  const hintId = useId();
  const freeHintId = useId();
  const { move, slot } = usePhoneEditing(compact);
  const kind = move?.kind ?? null;
  const gesture = gestureOf(move, change, endEdit, cancelEdit);
  const freeCanvas = useFreeCanvas({
    locale,
    frame,
    width: frameWidth,
    hintId: freeHintId,
    free,
    change: gesture.change,
    endEdit: gesture.end,
    cancelEdit: gesture.cancel,
    announce,
    compact,
    moving: kind === 'free',
  });
  const barred = part !== null && partKind(part) !== 'items';
  const motionPart = part ? animationPartOf(part) : undefined;
  const animates = section && motionPart ? partsOf(section).includes(motionPart) : false;
  const layout = [
    zoom,
    site.sections.map((entry) => entry.id).join(),
    section?.items.map((entry) => entry.id).join(),
    JSON.stringify(section?.offsets),
  ].join('|');
  const box = usePartBox(frame, part && barred ? partSelector(part) : null, frameWidth, layout);

  const view = useMemo<EditorView>(
    () => ({
      selectedId,
      hintId,
      picked: part ? { field: part.field, item: part.itemId, line: part.line, editing } : null,
      free: freeCanvas.view,
      freePicked: freeCanvas.freePicked,
    }),
    [selectedId, hintId, part, editing, freeCanvas.view, freeCanvas.freePicked],
  );
  const page = useMemo(() => renderSite(site, site.i18n.main, view), [site, view]);

  const nameOf = (ref: PartRef) =>
    partName(locale, ref, ref.itemId === undefined ? undefined : itemPosition(site, ref));

  const moving = usePartMove({
    frame,
    width: frameWidth,
    section,
    part,
    box,
    locale,
    nameOf,
    announce,
    change: gesture.change,
    endEdit: gesture.end,
    autoScroll: compact,
  });

  const clearOthers = (ref: ItemRef) => {
    free.pick(null);
    if (part && !(part.sectionId === ref.sectionId && part.itemId === ref.itemId)) setPicked(null);
  };

  const items = useItemMove({
    frame,
    width: frameWidth,
    site,
    selectedId,
    layout,
    typing: look !== null,
    locale,
    announce,
    change: gesture.change,
    endEdit: gesture.end,
    cancelEdit: gesture.cancel,
    onSelect,
    onAdopt: clearOthers,
    compact,
    moving: kind === 'item',
  });

  return {
    part,
    text,
    rule,
    barred,
    motionPart,
    animates,
    box,
    page,
    hintId,
    freeHintId,
    nameOf,
    freeCanvas,
    moving,
    items,
    move,
    slot,
  };
}

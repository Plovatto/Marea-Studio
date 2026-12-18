import { renderSite, type EditorView } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { setHidden } from './items.ts';
import { DEVICE_WIDTHS, frameZoom, type Device } from './layout-prefs.ts';
import { NAV_ID } from './nav-selection.ts';
import { PartBar } from './part-bar.tsx';
import {
  closestPart,
  itemPosition,
  PART_SELECTOR,
  partKey,
  partName,
  partRule,
  partSelector,
  partText,
  readPart,
  samePart,
  writePart,
  type PartRef,
} from './part-edit.ts';
import { PartOverlay, type CloseResult } from './part-overlay.tsx';
import { readLook, usePartBox } from './use-part-box.ts';

const t = createTranslator(studio);

const FLAT_FRAME =
  'rounded-2xl shadow-[0_30px_80px_rgba(20,18,30,0.22),0_0_0_1px_rgba(0,0,0,0.06)]';

const FRAME_CLASSES = {
  desktop: FLAT_FRAME,
  tablet: FLAT_FRAME,
  phone:
    'rounded-[36px] shadow-[0_30px_80px_rgba(20,18,30,0.22),0_0_0_1px_rgba(0,0,0,0.06),0_0_0_10px_#1b1a1f]',
} as const satisfies Record<Device, string>;

const PART_OUTLINE =
  '[&_[data-field]:hover]:outline-[1.5px] [&_[data-field]:hover]:outline-offset-4 [&_[data-field]:hover]:outline-[rgba(14,110,120,0.8)] [&_[data-field]:hover]:outline-dashed [&_[data-picked=true]]:outline-[1.5px] [&_[data-picked=true]]:outline-offset-4 [&_[data-picked=true]]:outline-[rgba(14,110,120,0.8)] [&_[data-picked=true]]:outline-dashed [&_[data-picked=editing]]:invisible';

interface CanvasProps {
  locale: Locale;
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  device: Device;
  onZoom: (zoom: number) => void;
  change: (operation: (site: Site) => Site, editing?: string) => boolean;
  endEdit: () => void;
  cancelEdit: () => void;
  announce: (message: string) => void;
}

export function Canvas({
  locale,
  site,
  selectedId,
  onSelect,
  device,
  onZoom,
  change,
  endEdit,
  cancelEdit,
  announce,
}: Readonly<CanvasProps>) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pointer = useRef(false);
  const takeFocus = useRef(false);
  const [available, setAvailable] = useState(900);
  const [picked, setPicked] = useState<PartRef | null>(null);
  const [look, setLook] = useState<CSSProperties | null>(null);
  const zoom = frameZoom(device, available);
  const section = site.sections.find((entry) => entry.id === selectedId);
  const part =
    picked && section && !section.hidden && picked.sectionId === section.id ? picked : null;
  const editing = part !== null && look !== null;
  const text = part ? partText(site, part) : undefined;
  const rule = part ? partRule(site, part) : undefined;
  const box = usePartBox(frame, part ? partSelector(part) : null, DEVICE_WIDTHS[device], zoom);

  const view = useMemo<EditorView>(
    () => ({
      selectedId,
      picked: part ? { field: part.field, item: part.itemId, line: part.line, editing } : null,
    }),
    [selectedId, part, editing],
  );

  useEffect(() => {
    root.current
      ?.querySelector('header.mb-header')
      ?.toggleAttribute('data-selected', selectedId === NAV_ID);
  }, [selectedId]);

  useEffect(() => {
    if (!part) {
      setPicked(null);
      setLook(null);
      return;
    }
    if (takeFocus.current) {
      takeFocus.current = false;
      frame.current?.querySelector<HTMLElement>(partSelector(part))?.focus({ preventScroll: true });
    }
  }, [part]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setAvailable((current) =>
        Math.abs(element.clientWidth - current) > 4 ? element.clientWidth : current,
      );
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    onZoom(zoom);
  }, [zoom, onZoom]);

  const nameOf = (ref: PartRef) =>
    partName(locale, ref, ref.itemId === undefined ? undefined : itemPosition(site, ref));

  const focusPart = (ref: PartRef) => {
    frame.current?.querySelector<HTMLElement>(partSelector(ref))?.focus({ preventScroll: true });
  };

  const choose = (ref: PartRef) => {
    setPicked(ref);
    announce(t(locale, 'partSelected', { part: nameOf(ref) }));
  };

  const startEdit = (ref: PartRef) => {
    const element = frame.current?.querySelector(partSelector(ref));
    if (!element || !partRule(site, ref)) return;
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    setPicked(ref);
    setLook(readLook(element));
    announce(t(locale, 'partEditing', { part: nameOf(ref) }));
  };

  const finishEdit = (result: CloseResult, focusAfter: boolean) => {
    if (!part) return;
    if (result === 'commit') endEdit();
    else cancelEdit();
    announce(
      t(locale, result === 'commit' ? 'partEditDone' : 'partEditCancelled', { part: nameOf(part) }),
    );
    if (!focusAfter) {
      setLook(null);
      return;
    }
    flushSync(() => {
      setLook(null);
    });
    focusPart(part);
  };

  const remove = (ref: PartRef) => {
    const { hide } = ref;
    if (!hide) return;
    change((current) => setHidden(current, ref.sectionId, hide, true));
    flushSync(() => {
      setPicked(null);
    });
    announce(t(locale, 'partRemoved', { part: nameOf(ref) }));
    pointer.current = true;
    frame.current
      ?.querySelector<HTMLElement>(`section[id="${ref.sectionId}"] ${PART_SELECTOR}`)
      ?.focus({ preventScroll: true });
    pointer.current = false;
  };

  const pick = (event: MouseEvent) => {
    pointer.current = false;
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]')) return;
    event.preventDefault();
    const sectionElement = target.closest('section.mb-section');
    const id = sectionElement?.id ?? (target.closest('header.mb-header') ? NAV_ID : null);
    const element = sectionElement ? closestPart(target) : null;
    const ref = element ? readPart(element) : undefined;
    if (ref) {
      if (id !== selectedId) onSelect(id);
      if (samePart(ref, part)) {
        startEdit(ref);
      } else {
        takeFocus.current = true;
        choose(ref);
      }
      return;
    }
    if (part && id === selectedId) {
      setPicked(null);
      return;
    }
    onSelect(id === selectedId ? null : id);
  };

  const onDoubleClick = (event: MouseEvent) => {
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]') || !target.closest('section.mb-section')) return;
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (ref) startEdit(ref);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    pointer.current = false;
    if (event.key === 'Escape' && part) {
      event.preventDefault();
      event.stopPropagation();
      setPicked(null);
      return;
    }
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]')) return;
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (!ref) return;
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      startEdit(ref);
    } else if (event.key === 'Delete') {
      event.preventDefault();
      remove(ref);
    }
  };

  const onFocus = (event: FocusEvent) => {
    const { target } = event;
    if (pointer.current || !target.matches(PART_SELECTOR)) return;
    const ref = readPart(target);
    if (ref && !samePart(ref, part)) choose(ref);
  };

  return (
    <div
      ref={root}
      data-testid="canvas"
      role="presentation"
      onMouseDownCapture={() => {
        pointer.current = true;
      }}
      onClickCapture={pick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onFocusCapture={onFocus}
      className={`flex min-h-0 justify-center overflow-auto bg-cv bg-[radial-gradient(var(--marea-dot)_1px,transparent_1px)] bg-[length:18px_18px] px-6 pt-[26px] pb-[130px] [&_[data-selected]]:-outline-offset-2 [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-[#0e6e78] [&_[data-selected]]:outline-solid ${PART_OUTLINE}`}
    >
      <div
        ref={frame}
        data-testid="frame"
        className={`relative flex-none self-start overflow-hidden bg-surface ${FRAME_CLASSES[device]}`}
        style={{ width: DEVICE_WIDTHS[device], zoom }}
      >
        {renderSite(site, site.i18n.main, view)}
        {part && box && text && !editing ? (
          <PartBar
            locale={locale}
            box={box}
            name={nameOf(part)}
            onEdit={() => {
              startEdit(part);
            }}
            onRemove={
              part.hide
                ? () => {
                    remove(part);
                  }
                : undefined
            }
          />
        ) : null}
        {part && look && box && rule && text !== undefined ? (
          <PartOverlay
            key={partKey(part)}
            locale={locale}
            box={box}
            look={look}
            label={t(locale, 'partEditField', { part: nameOf(part) })}
            initial={text}
            rule={rule}
            onText={(value) => {
              change((current) => writePart(current, part, value), partKey(part));
            }}
            onClose={finishEdit}
          />
        ) : null}
      </div>
    </div>
  );
}

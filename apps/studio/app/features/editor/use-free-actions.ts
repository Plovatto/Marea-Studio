import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { LIMITS, type FreeKind, type Site } from '@marea/schema';
import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { PostFailure } from '../../lib/post-json.ts';
import type { Section } from '../../lib/sections.ts';
import { FREE_KIND_KEYS } from './free-catalog.tsx';
import {
  addFree,
  addImages,
  duplicateFree,
  freeAt,
  freeAtEdge,
  freeCount,
  freeIdMaker,
  freshFreeId,
  layerFree,
  newFree,
  removeFree,
  roomForFree,
  type Free,
  type FreeRef,
  type FreeRefusal,
  type FreeSpot,
  type LayerMove,
} from './free-ops.ts';
import { FREE_SELECTOR } from './free-place.ts';
import { failureText } from './image-upload-field.tsx';
import { uploadPhotos, type UploadImage } from './image-upload.ts';
import { focusTarget, PART_SELECTOR } from './part-edit.ts';
import type { Change } from './part-place.ts';

const t = createTranslator(studio);

const refusalText = (locale: Locale, refusal: FreeRefusal) =>
  refusal === 'section'
    ? t(locale, 'freeSectionFull', { max: LIMITS.freePerSection })
    : t(locale, 'freeSiteFull', { max: LIMITS.freePerSite });

function photoRoom(site: Site, section: Section, wanted: number) {
  const inSection = LIMITS.freePerSection - section.free.length;
  const inSite = LIMITS.freePerSite - freeCount(site);
  const room = Math.min(inSection, inSite);
  if (wanted <= room) return { room, capped: null };
  const capped: FreeRefusal = inSection <= inSite ? 'section' : 'site';
  return { room, capped };
}

interface DropOutcome {
  placed: number;
  total: number;
  failure: PostFailure | undefined;
  capped: FreeRefusal | null;
}

function droppedText(locale: Locale, { placed, total, failure, capped }: DropOutcome) {
  if (placed === total) {
    return total === 1
      ? t(locale, 'freeImageDropped')
      : t(locale, 'freeImagesDropped', { count: total });
  }
  const parts = [
    ...(placed > 0 ? [t(locale, 'freeImagesPartial', { placed, total })] : []),
    ...(failure ? [failureText(locale, failure)] : []),
    ...(capped ? [refusalText(locale, capped)] : []),
  ];
  return parts.length > 0 ? parts.join(' ') : translateError(locale, 'error.unexpected');
}

export const INSPECTOR_TAB = 'aside[data-inspector] [role="tab"][aria-selected="true"]';

const NAME_KEYS = {
  ...FREE_KIND_KEYS,
  texto: 'freeNameText',
  botao: 'freeNameButton',
} as const satisfies Record<FreeKind, string>;

export const freeName = (locale: Locale, element: Pick<Free, 'kind'>) =>
  t(locale, NAME_KEYS[element.kind]);

function spokenText(element: Free) {
  if ('text' in element) return element.text;
  return element.kind === 'imagem' ? (element.image?.alt ?? '') : '';
}

export function freeLabel(locale: Locale, element: Free) {
  const name = freeName(locale, element);
  const text = spokenText(element);
  return text ? t(locale, 'freeLabel', { name, text }) : name;
}

interface FreeActionsOptions {
  locale: Locale;
  site: Site;
  selectedId: string | null;
  change: Change;
  select: (id: string | null) => void;
  announce: (message: string) => void;
  flash: (message: string) => void;
  frame: RefObject<HTMLElement | null>;
  unpickPart: () => void;
  upload: UploadImage;
}

export function useFreeActions({
  locale,
  site,
  selectedId,
  change,
  select,
  announce,
  flash,
  frame,
  unpickPart,
  upload,
}: FreeActionsOptions) {
  const [chosen, setChosen] = useState<FreeRef | null>(null);
  const [seen, setSeen] = useState(selectedId);
  const quiet = useRef(false);
  const sending = useRef(false);
  if (seen !== selectedId) {
    setSeen(selectedId);
    if (chosen && chosen.sectionId !== selectedId) setChosen(null);
  }
  const inSelected = chosen !== null && chosen.sectionId === selectedId;
  const element = inSelected ? freeAt(site, chosen) : undefined;
  const picked = element && chosen ? chosen : null;

  const tell = (message: string) => {
    flash(message);
    announce(message);
  };

  const refuse = (refusal: FreeRefusal) => {
    tell(refusalText(locale, refusal));
  };

  const choose = (ref: FreeRef) => {
    unpickPart();
    setChosen(ref);
  };

  const pick = (ref: FreeRef | null) => {
    if (!ref) {
      setChosen(null);
      return;
    }
    if (ref.sectionId !== selectedId) select(ref.sectionId);
    choose(ref);
  };

  const add = (kind: FreeKind, sectionId?: string, spot?: FreeSpot, editing?: string) => {
    const target =
      site.sections.find((section) => section.id === (sectionId ?? selectedId)) ??
      site.sections.find((section) => !section.hidden);
    if (!target) {
      tell(t(locale, 'freeNoSection'));
      return undefined;
    }
    const refusal = roomForFree(site, target.id);
    if (refusal) {
      refuse(refusal);
      return undefined;
    }
    const created = newFree(kind, target, site.i18n.main, spot);
    const switched = target.id !== selectedId;
    if (switched) select(target.id);
    if (!change((current) => addFree(current, target.id, created), editing)) {
      if (switched) select(selectedId);
      return undefined;
    }
    const ref = { sectionId: target.id, id: created.id };
    choose(ref);
    tell(t(locale, 'freePlaced', { name: freeName(locale, created) }));
    return ref;
  };

  const addPhotos = async (
    files: readonly File[],
    sectionId: string,
    spot: FreeSpot,
    editing: string,
  ): Promise<readonly FreeRef[]> => {
    const section = site.sections.find((entry) => entry.id === sectionId);
    const refusal = roomForFree(site, sectionId);
    if (!section || refusal) {
      refuse(refusal ?? 'section');
      return [];
    }
    if (sending.current) {
      announce(t(locale, 'imageUploading'));
      return [];
    }
    sending.current = true;
    tell(t(locale, 'imageUploading'));
    const { room, capped } = photoRoom(site, section, files.length);
    const sent = await uploadPhotos(files.slice(0, room), upload).finally(() => {
      sending.current = false;
    });
    const nextId = freeIdMaker(section);
    const images = sent.keys.map((key) => ({ id: nextId(), key }));
    const placed = flushSync(() => {
      const last = images.at(-1);
      if (!last) return [];
      select(sectionId);
      const done = change(
        (current) => addImages(current, sectionId, images, spot, current.i18n.main),
        editing,
      );
      if (!done) return [];
      choose({ sectionId, id: last.id });
      return images.map(({ id }) => ({ sectionId, id }));
    });
    tell(
      droppedText(locale, {
        placed: placed.length,
        total: files.length,
        failure: sent.failure,
        capped,
      }),
    );
    return placed;
  };

  const layer = (ref: FreeRef, move: LayerMove) => {
    const element = freeAt(site, ref);
    if (!element) return;
    const name = freeName(locale, element);
    if (freeAtEdge(site, ref, move)) {
      announce(t(locale, move === 'front' ? 'freeFrontAlready' : 'freeBackAlready', { name }));
      return;
    }
    if (!change((current) => layerFree(current, ref, move))) return;
    announce(t(locale, move === 'front' ? 'freeFrontDone' : 'freeBackDone', { name }));
  };

  const duplicate = (ref: FreeRef) => {
    const section = site.sections.find((entry) => entry.id === ref.sectionId);
    if (!section) return;
    const refusal = roomForFree(site, ref.sectionId);
    if (refusal) {
      refuse(refusal);
      return;
    }
    const id = freshFreeId(section);
    if (!change((current) => duplicateFree(current, ref, id))) return;
    pick({ sectionId: ref.sectionId, id });
    announce(t(locale, 'freeDuplicated'));
  };

  const remove = (ref: FreeRef) => {
    const gone = freeAt(site, ref);
    if (!gone) return;
    const done = flushSync(() => {
      const removed = change((current) => removeFree(current, ref));
      if (removed) setChosen(null);
      return removed;
    });
    if (!done) return;
    const section = frame.current?.querySelector(`section[id="${ref.sectionId}"]`);
    const next = [
      ...(section?.querySelectorAll<HTMLElement>(FREE_SELECTOR) ?? []),
      ...(section?.querySelectorAll<HTMLElement>(PART_SELECTOR) ?? []),
    ];
    quiet.current = true;
    if (!next.some(focusTarget)) {
      const fallback =
        document.querySelector<HTMLElement>('[data-restore]') ??
        document.querySelector<HTMLElement>(INSPECTOR_TAB);
      fallback?.focus({ preventScroll: true });
    }
    quiet.current = false;
    announce(t(locale, 'freeRemoved', { name: freeName(locale, gone) }));
  };

  return { picked, element, pick, add, addPhotos, duplicate, remove, layer, quiet };
}

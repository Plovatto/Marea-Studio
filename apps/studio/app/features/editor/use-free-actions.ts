import { createTranslator, studio, type Locale } from '@marea/i18n';
import { LIMITS, type FreeKind, type Site } from '@marea/schema';
import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { FREE_KIND_KEYS } from './free-catalog.tsx';
import {
  addFree,
  duplicateFree,
  freeAt,
  freshFreeId,
  newFree,
  removeFree,
  roomForFree,
  type Free,
  type FreeRef,
  type FreeRefusal,
  type FreeSpot,
} from './free-ops.ts';
import { FREE_SELECTOR } from './free-place.ts';
import { focusTarget, PART_SELECTOR } from './part-edit.ts';
import type { Change } from './part-place.ts';

const t = createTranslator(studio);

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
}: FreeActionsOptions) {
  const [chosen, setChosen] = useState<FreeRef | null>(null);
  const [seen, setSeen] = useState(selectedId);
  const quiet = useRef(false);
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
    tell(
      refusal === 'section'
        ? t(locale, 'freeSectionFull', { max: LIMITS.freePerSection })
        : t(locale, 'freeSiteFull', { max: LIMITS.freePerSite }),
    );
  };

  const pick = (ref: FreeRef | null) => {
    if (ref) unpickPart();
    if (ref && ref.sectionId !== selectedId) select(ref.sectionId);
    setChosen(ref);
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
    const ref = { sectionId: target.id, id: created.id };
    pick(ref);
    if (!change((current) => addFree(current, target.id, created), editing)) {
      setChosen(null);
      return undefined;
    }
    tell(t(locale, 'freePlaced', { name: freeName(locale, created) }));
    return ref;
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

  return { picked, element, pick, add, duplicate, remove, quiet };
}

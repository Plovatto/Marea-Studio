import { createTranslator, studio, type Locale } from '@marea/i18n';
import { LIMITS, type FreeKind, type Site } from '@marea/schema';
import { useState, type RefObject } from 'react';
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
}: FreeActionsOptions) {
  const [chosen, setChosen] = useState<FreeRef | null>(null);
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
    if (ref && ref.sectionId !== selectedId) select(ref.sectionId);
    setChosen(ref);
  };

  const add = (kind: FreeKind, sectionId?: string, spot?: FreeSpot) => {
    const target =
      site.sections.find((section) => section.id === (sectionId ?? selectedId)) ??
      site.sections.find((section) => !section.hidden);
    if (!target) {
      tell(t(locale, 'freeNoSection'));
      return;
    }
    const refusal = roomForFree(site, target.id);
    if (refusal) {
      refuse(refusal);
      return;
    }
    const created = newFree(kind, target, site.i18n.main, spot);
    if (!change((current) => addFree(current, target.id, created))) return;
    pick({ sectionId: target.id, id: created.id });
    tell(t(locale, 'freePlaced', { name: freeName(locale, created) }));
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
    next.some(focusTarget);
    announce(t(locale, 'freeRemoved', { name: freeName(locale, gone) }));
  };

  return { picked, element, pick, add, duplicate, remove };
}

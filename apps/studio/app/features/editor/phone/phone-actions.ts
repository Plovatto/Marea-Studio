import { createTranslator, itemMove, phone, studio, type Locale } from '@marea/i18n';
import { typedFree, type Free, type LayerMove } from '../free/index.ts';
import type { SheetAction } from '../move/index.ts';
import type { LayerStep } from '../move/index.ts';
import type { MoveKind } from '../move/index.ts';

const tStudio = createTranslator(studio);
const tPhone = createTranslator(phone);
const tItem = createTranslator(itemMove);

const LAYER_STEPS = [
  'forward',
  'backward',
  'front',
  'back',
] as const satisfies readonly LayerStep[];

export interface FreeSheet {
  element: Free;
  chooseImage: () => void;
  edit: () => boolean;
  duplicate: () => void;
  remove: () => void;
  layer: (move: LayerMove) => void;
  onStyle: () => void;
  onAnimate: () => void;
}

export interface PartSheet {
  primary: { label: string; onClick: () => void };
  onAnimate: (() => void) | undefined;
  movable: boolean;
  moved: boolean;
  onReset: () => void;
  onRemove: (() => void) | undefined;
}

export interface CardSheet {
  moved: boolean;
  onLayer: (step: LayerStep) => void;
  onReset: () => void;
}

export interface PhoneActionsInput {
  locale: Locale;
  free: FreeSheet | null;
  part: PartSheet | null;
  item: CardSheet | null;
  onMove: (kind: MoveKind) => void;
}

function freeActions(locale: Locale, free: FreeSheet, onMove: PhoneActionsInput['onMove']) {
  const image = free.element.kind === 'imagem';
  const actions: SheetAction[] = [];
  if (image) {
    actions.push({ id: 'image', label: tPhone(locale, 'changeImage'), onClick: free.chooseImage });
  }
  if (typedFree(free.element.kind)) {
    actions.push({
      id: 'edit',
      label: tStudio(locale, 'partEdit'),
      onClick: () => {
        free.edit();
      },
    });
  }
  actions.push(
    { id: 'style', label: tStudio(locale, 'freeStyle'), onClick: free.onStyle },
    { id: 'animate', label: tStudio(locale, 'partAnimate'), onClick: free.onAnimate },
    {
      id: 'move',
      label: tPhone(locale, 'moveStart'),
      onClick: () => {
        onMove('free');
      },
    },
    {
      id: 'front',
      label: tStudio(locale, 'freeFront'),
      onClick: () => {
        free.layer('front');
      },
    },
    {
      id: 'back',
      label: tStudio(locale, 'freeBack'),
      onClick: () => {
        free.layer('back');
      },
    },
    { id: 'duplicate', label: tStudio(locale, 'freeDuplicate'), onClick: free.duplicate },
    { id: 'remove', label: tStudio(locale, 'freeRemove'), onClick: free.remove, danger: true },
  );
  return actions;
}

function partActions(
  locale: Locale,
  part: PartSheet,
  both: boolean,
  onMove: PhoneActionsInput['onMove'],
) {
  const actions: SheetAction[] = [{ id: 'primary', ...part.primary }];
  if (part.onAnimate) {
    actions.push({ id: 'animate', label: tStudio(locale, 'partAnimate'), onClick: part.onAnimate });
  }
  if (part.movable) {
    actions.push({
      id: 'move-part',
      label: tPhone(locale, both ? 'moveText' : 'moveStart'),
      onClick: () => {
        onMove('part');
      },
    });
  }
  if (part.moved) {
    actions.push({ id: 'reset-part', label: tStudio(locale, 'partReset'), onClick: part.onReset });
  }
  if (part.onRemove) {
    actions.push({
      id: 'remove-part',
      label: tStudio(locale, 'partRemove'),
      onClick: part.onRemove,
      danger: true,
    });
  }
  return actions;
}

function itemActions(
  locale: Locale,
  item: CardSheet,
  both: boolean,
  onMove: PhoneActionsInput['onMove'],
) {
  const actions: SheetAction[] = [
    {
      id: 'move-item',
      label: tPhone(locale, both ? 'moveCard' : 'moveStart'),
      onClick: () => {
        onMove('item');
      },
    },
    ...LAYER_STEPS.map((step) => ({
      id: `layer-${step}`,
      label: tItem(locale, step),
      onClick: () => {
        item.onLayer(step);
      },
    })),
  ];
  if (item.moved) {
    actions.push({ id: 'reset-item', label: tItem(locale, 'reset'), onClick: item.onReset });
  }
  return actions;
}

export function phoneActions({ locale, free, part, item, onMove }: PhoneActionsInput) {
  if (free) return freeActions(locale, free, onMove);
  const both = part?.movable === true && item !== null;
  return [
    ...(part ? partActions(locale, part, both, onMove) : []),
    ...(item ? itemActions(locale, item, both, onMove) : []),
  ];
}

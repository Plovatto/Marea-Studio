import type { CUSTOM_LOOK_KINDS } from './enums.ts';

export type CustomLookKind = (typeof CUSTOM_LOOK_KINDS)[number];

export const CUSTOM_STYLE_SLOTS = { buttons: 'customButton', cards: 'customCard' } as const;

interface ChosenStyles<Style> {
  theme: { customButton?: string | undefined; customCard?: string | undefined };
  customStyles: Record<CustomLookKind, readonly (Style & { id: string })[]>;
}

export const chosenStyle = <Style>(
  site: ChosenStyles<Style>,
  kind: CustomLookKind,
): (Style & { id: string }) | undefined => {
  const chosen = site.theme[CUSTOM_STYLE_SLOTS[kind]];
  return chosen === undefined
    ? undefined
    : site.customStyles[kind].find((style) => style.id === chosen);
};

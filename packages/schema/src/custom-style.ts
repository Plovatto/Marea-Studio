import { z } from 'zod';
import {
  CUSTOM_ANIMATIONS,
  CUSTOM_LOOK_KINDS,
  CUSTOM_STYLE_KINDS,
  GRADIENT_ANGLES,
} from './enums.ts';
import { color, id, line, uniqueIds } from './fields.ts';
import { LIMITS } from './limits.ts';
import { presetBackground } from './section.ts';

const whole = (min: number, max: number) => z.int().min(min).max(max);

const lookShape = {
  name: line(1, LIMITS.customStyleName),
  fill: color.optional(),
  text: color.optional(),
  gradient: z
    .strictObject({ from: color, to: color, angle: z.literal(GRADIENT_ANGLES) })
    .optional(),
  border: z.strictObject({ width: whole(1, LIMITS.customBorder), color }).optional(),
  radius: whole(0, LIMITS.customRadius).optional(),
  shadow: z
    .strictObject({
      y: whole(0, LIMITS.customShadowY),
      blur: whole(0, LIMITS.customShadowBlur),
      color,
      opacity: whole(LIMITS.customShadowOpacityMin, 100),
    })
    .optional(),
  glow: z.strictObject({ size: whole(LIMITS.customGlowMin, LIMITS.customGlow), color }).optional(),
  animation: z.enum(CUSTOM_ANIMATIONS).optional(),
};

const ONE_FILL = 'has both a fill and a gradient';

const oneFill = (look: { fill?: string | undefined; gradient?: object | undefined }) =>
  look.fill === undefined || look.gradient === undefined;

export const customLook = z.strictObject(lookShape).refine(oneFill, ONE_FILL);

const customStyle = z.strictObject({ id, ...lookShape }).refine(oneFill, ONE_FILL);

const presetShape = { name: lookShape.name, background: presetBackground };

export const backgroundPreset = z.strictObject(presetShape);

const catalog = <Item extends z.ZodType<{ id: string }>>(item: Item) =>
  z.array(item).max(LIMITS.customStyles).refine(uniqueIds, 'repeats an id');

const lookList = catalog(customStyle);

export const customStyles = z.strictObject({
  buttons: lookList,
  cards: lookList,
  backgrounds: catalog(z.strictObject({ id, ...presetShape })).default([]),
});

export type CustomStyleKind = (typeof CUSTOM_STYLE_KINDS)[number];

export type CustomLookKind = (typeof CUSTOM_LOOK_KINDS)[number];

export type CustomStyle = z.infer<typeof customStyle>;

export const CUSTOM_STYLE_SLOTS = { buttons: 'customButton', cards: 'customCard' } as const;

interface Styled {
  theme: { customButton?: string | undefined; customCard?: string | undefined };
  customStyles: z.infer<typeof customStyles>;
}

export const chosenStyle = (site: Styled, kind: CustomLookKind): CustomStyle | undefined => {
  const chosen = site.theme[CUSTOM_STYLE_SLOTS[kind]];
  return chosen === undefined
    ? undefined
    : site.customStyles[kind].find((style) => style.id === chosen);
};

const BUILT_IN = { buttons: 'button', cards: 'card' } as const;

export function releaseOwnStyles<Theme extends Styled['theme']>(
  theme: Theme,
  changed: object,
): Theme {
  const next = { ...theme };
  for (const kind of CUSTOM_LOOK_KINDS) {
    const own = CUSTOM_STYLE_SLOTS[kind];
    if (BUILT_IN[kind] in changed && !(own in changed)) Reflect.deleteProperty(next, own);
  }
  return next;
}

export const sameOwnStyles = (first: Styled['theme'], second: Styled['theme']) =>
  first.customButton === second.customButton && first.customCard === second.customCard;

export const missingStyles = (site: Styled): string[][] =>
  CUSTOM_LOOK_KINDS.filter((kind) => site.theme[CUSTOM_STYLE_SLOTS[kind]] !== undefined)
    .filter((kind) => chosenStyle(site, kind) === undefined)
    .map((kind) => ['theme', CUSTOM_STYLE_SLOTS[kind]]);

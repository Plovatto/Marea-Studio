import {
  ANIMATION_PARTS,
  animationValueSchema,
  backgroundSchema,
  CUSTOM_STYLE_KINDS,
  CUSTOM_STYLE_SLOTS,
  customLookSchema,
  idSchema,
} from '@marea/schema';
import { z } from 'zod';
import { defineTool, withSection } from './define.ts';

const PARTS = [...new Set(Object.values(ANIMATION_PARTS).flat())];

export const setBackground = defineTool({
  name: 'set_background',
  description:
    'Set the background of one section: the page theme, a flat color, a gradient, one of the uploaded images of this site, a pattern, or an animated "mare" background with its own colors and settings.',
  args: z.strictObject({ sectionId: idSchema, background: backgroundSchema }),
  apply: (site, { sectionId, background }) =>
    withSection(site, sectionId, (section) => ({ ...section, background })),
});

export const setAnimation = defineTool({
  name: 'set_animation',
  description:
    'Set how one part of a section appears and reacts: entrance, duration, delay, easing, loop and, for lists, buttons and media, a hover effect and the stagger between items. Parts a section type does not have are refused.',
  args: z.strictObject({
    sectionId: idSchema,
    part: z.enum(PARTS),
    animation: animationValueSchema,
  }),
  apply: (site, { sectionId, part, animation }) =>
    withSection(site, sectionId, (section) => ({
      ...section,
      animation: { ...section.animation, [part]: animation },
    })),
});

export const createCustomStyle = defineTool({
  name: 'create_custom_style',
  description:
    'Create an own button or card style for this site and use it on the whole page. Only these properties exist: a flat fill or a gradient, text color, border, corner radius, shadow, glow and a gentle looping animation. Colors are hex. Leave a property out to keep the page default.',
  args: z.strictObject({ kind: z.enum(CUSTOM_STYLE_KINDS), style: customLookSchema }),
  apply: (site, { kind, style }, ctx) => {
    const created = { ...style, id: ctx.newId() };
    return {
      candidate: {
        ...site,
        theme: { ...site.theme, [CUSTOM_STYLE_SLOTS[kind]]: created.id },
        customStyles: { ...site.customStyles, [kind]: [...site.customStyles[kind], created] },
      },
    };
  },
});

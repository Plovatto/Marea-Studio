import { ANIMATION_PARTS, animationValueSchema, backgroundSchema, idSchema } from '@marea/schema';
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

import {
  ANIMATION_PARTS,
  animationValueSchema,
  backgroundPresetSchema,
  backgroundSchema,
  CUSTOM_STYLE_KINDS,
  CUSTOM_STYLE_SLOTS,
  customLookSchema,
  idSchema,
  roomForMare,
  type Site,
} from '@marea/schema';
import { z } from 'zod';
import { defineTool, REJECTED, withSection } from './define.ts';
import { legibleLook } from './legible.ts';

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

type Preset = z.output<typeof backgroundPresetSchema>;

function savePreset(site: Site, preset: Preset, id: string, sectionId: string | undefined) {
  const backgrounds = [...site.customStyles.backgrounds, { ...preset, id }];
  const saved = { ...site, customStyles: { ...site.customStyles, backgrounds } };
  if (sectionId === undefined) return { candidate: saved };
  const { background } = preset;
  return withSection(saved, sectionId, (section) =>
    background.type === 'mare' && !roomForMare(saved, sectionId)
      ? section
      : { ...section, background },
  );
}

export const createCustomStyle = defineTool({
  name: 'create_custom_style',
  description:
    'Create an own button style, card style or section background for this site. Colors are hex. Buttons and cards: send style, which is then used on the whole page. Only these properties exist: a flat fill or a gradient, text color, border, corner radius, shadow, glow and a gentle looping animation; leave a property out to keep the page default. Backgrounds: send preset (a name and a flat color, gradient, pattern or animated "mare" background), which is saved to the catalog of the site, and optionally sectionId to also use it on that section.',
  args: z
    .strictObject({
      kind: z.enum(CUSTOM_STYLE_KINDS),
      style: customLookSchema.optional(),
      preset: backgroundPresetSchema.optional(),
      sectionId: idSchema.optional(),
    })
    .refine(
      ({ kind, style, preset, sectionId }) =>
        kind === 'backgrounds'
          ? preset !== undefined && style === undefined
          : style !== undefined && preset === undefined && sectionId === undefined,
      { path: ['kind'], error: 'does not match the fields sent' },
    ),
  apply: (site, { kind, style, preset, sectionId }, ctx) => {
    if (preset) return savePreset(site, preset, ctx.newId(), sectionId);
    if (kind === 'backgrounds' || !style) return REJECTED;
    const created = { ...legibleLook(style), id: ctx.newId() };
    return {
      candidate: {
        ...site,
        theme: { ...site.theme, [CUSTOM_STYLE_SLOTS[kind]]: created.id },
        customStyles: { ...site.customStyles, [kind]: [...site.customStyles[kind], created] },
      },
    };
  },
});

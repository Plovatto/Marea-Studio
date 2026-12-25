import {
  applyEffect,
  colorsOf,
  EFFECT_IDS,
  EFFECT_INTENSITIES,
  type EffectId,
} from '@marea/effects';
import {
  DECORATION_ANCHORS,
  decorationArtSchema,
  idSchema,
  LIMITS,
  sectionStyleSchema,
  STYLE_TARGETS,
  styleHidesDecorations,
} from '@marea/schema';
import { z } from 'zod';
import { defineTool, REJECTED, withSection } from './define.ts';
import type { Section } from './types.ts';

const HELD_BACK = ['title-glow', 'title-shadow-hard'] as const;

export type OfferedEffect = Exclude<EffectId, (typeof HELD_BACK)[number]>;

const isOffered = (id: EffectId): id is OfferedEffect => !HELD_BACK.some((held) => held === id);

export const OFFERED_EFFECT_IDS = EFFECT_IDS.filter(isOffered);

const setStyleArgs = z
  .strictObject({
    sectionId: idSchema,
    style: z
      .unknown()
      .pipe(sectionStyleSchema)
      .meta({
        type: 'object',
        description:
          'Object whose keys are the parts to set (section, background, card, button, title, image).',
      })
      .optional(),
    clear: z.array(z.enum(STYLE_TARGETS)).max(STYLE_TARGETS.length).optional(),
  })
  .refine(
    ({ style, clear }) => Object.keys(style ?? {}).length > 0 || (clear ?? []).length > 0,
    'needs a style or a target to clear',
  )
  .refine(
    ({ style, clear }) => !(clear ?? []).some((target) => style?.[target] !== undefined),
    'clears a target it also sets',
  );

const withoutTargets = (section: Section, cleared: readonly string[]) =>
  Object.fromEntries(
    Object.entries(section.style ?? {}).filter(([target]) => !cleared.includes(target)),
  );

export const applyEffectTool = defineTool({
  name: 'apply_effect',
  description:
    'Apply one effect of the gallery to one section: the effect id and an intensity (soft, medium or strong). The gallery expands it with the colors of the page theme and places it on the right parts of the section (cards, background, buttons or titles). Always prefer this to set_style when an effect fits.',
  args: z.strictObject({
    sectionId: idSchema,
    effect: z.enum(OFFERED_EFFECT_IDS),
    intensity: z.enum(EFFECT_INTENSITIES),
  }),
  apply: (site, { sectionId, effect, intensity }) => {
    const target = site.sections.find((section) => section.id === sectionId);
    if (!target) return { code: 'ai.tool_target_missing' };
    const applied = applyEffect(target.style, { id: effect, intensity }, colorsOf(site.theme));
    if (!applied.ok) return REJECTED;
    const attempt = withSection(site, sectionId, (section) => ({
      ...section,
      style: applied.style,
    }));
    return 'candidate' in attempt ? { ...attempt, replaced: applied.replaced } : attempt;
  },
});

export const setStyle = defineTool({
  name: 'set_style',
  description:
    'Compose the style of the parts of one section from the primitives when no gallery effect fits: section, background, card, button, title, image. Each part sent replaces that part completely, so send all of its fields; parts not sent stay as they are; clear lists parts to take the style off. Closed lists and ranges only; there is no free CSS.',
  args: setStyleArgs,
  apply: (site, { sectionId, style, clear }) =>
    withSection(site, sectionId, (section) => {
      const merged = { ...withoutTargets(section, clear ?? []), ...style };
      return { ...section, style: Object.keys(merged).length === 0 ? undefined : merged };
    }),
});

export const addDecoration = defineTool({
  name: 'add_decoration',
  description:
    'Add one decorative drawing to a section: a flower, leaf, wave, star or any simple shape built from the allowed shapes. Only when the gallery and the primitives cannot make what the owner asked. art is a JSON tree {tag, attrs, children}, never SVG text. The id is made by the editor, never by you. A section with a background effect, glass or a translucent surface draws no decoration and refuses this call.',
  args: z.strictObject({
    sectionId: idSchema,
    anchor: z.enum(DECORATION_ANCHORS),
    size: z.int().min(LIMITS.decorationSizeMin).max(LIMITS.decorationSize),
    rotation: z.int().min(-LIMITS.decorationRotation).max(LIMITS.decorationRotation),
    opacity: z.int().min(LIMITS.decorationOpacityMin).max(100),
    art: decorationArtSchema.meta({
      type: 'object',
      description: 'JSON tree {tag, attrs, children}; the root tag is svg with a viewBox.',
    }),
  }),
  apply: (site, { sectionId, ...drawing }, ctx) => {
    const target = site.sections.find((section) => section.id === sectionId);
    if (target && styleHidesDecorations(target.style)) return REJECTED;
    return withSection(site, sectionId, (section) => ({
      ...section,
      decorations: [...(section.decorations ?? []), { id: ctx.newId(), ...drawing }],
    }));
  },
});

export const removeDecoration = defineTool({
  name: 'remove_decoration',
  description: 'Remove one decorative drawing of a section, by the id shown in the page.',
  args: z.strictObject({ sectionId: idSchema, decorationId: idSchema }),
  apply: (site, { sectionId, decorationId }) =>
    withSection(site, sectionId, (section) => {
      const kept = (section.decorations ?? []).filter((entry) => entry.id !== decorationId);
      return kept.length === (section.decorations ?? []).length
        ? undefined
        : { ...section, decorations: kept };
    }),
});

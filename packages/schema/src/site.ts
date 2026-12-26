import { z } from 'zod';
import { imagePrefix, publicImagePrefix } from './address.ts';
import { apps, isDeadAppSection, missingAppSections } from './apps.ts';
import { customStyles, missingStyles } from './custom-style.ts';
import {
  decorationBytesTotal,
  decorationCount,
  decorationDataTotal,
  decorationIdsHold,
  decorationNodeTotal,
} from './decoration.ts';
import { imageKey, line, uniqueIds } from './fields.ts';
import { i18n } from './i18n.ts';
import { misplacedTranslations, translations } from './translation.ts';
import { LIMITS } from './limits.ts';
import { nav } from './nav.ts';
import { goalsSchema, vibeSchema } from './purpose.ts';
import { sectionSchema } from './section.ts';
import { styleBytesTotal } from './style.ts';
import { theme } from './theme.ts';

type Sections = z.infer<typeof sectionSchema>[];

const animated = (sections: Sections) =>
  sections.filter((section) => section.background.type === 'mare');

export const roomForMare = (site: { sections: Sections }, id: string) =>
  animated(site.sections).filter((section) => section.id !== id).length < LIMITS.mareSections;

const SECTION_RULES: readonly (readonly [(sections: Sections) => boolean, string])[] = [
  [uniqueIds, 'repeats an id'],
  [(sections) => animated(sections).length <= LIMITS.mareSections, 'too many animated backgrounds'],
  [
    (sections) =>
      sections.reduce((total, section) => total + section.free.length, 0) <= LIMITS.freePerSite,
    'has too many free elements',
  ],
  [(sections) => styleBytesTotal(sections) <= LIMITS.styleBytes, 'has too much element style'],
  [
    (sections) => decorationCount(sections) <= LIMITS.decorationsPerPage,
    'has too many decorations',
  ],
  [
    (sections) => decorationBytesTotal(sections) <= LIMITS.decorationBytesTotal,
    'has too much decoration art',
  ],
  [
    (sections) => decorationNodeTotal(sections) <= LIMITS.decorationNodesTotal,
    'has too many decoration elements',
  ],
  [
    (sections) => decorationDataTotal(sections) <= LIMITS.decorationPathTotal,
    'has too much decoration path data',
  ],
  [decorationIdsHold, 'repeats a decoration id'],
];

interface Linked {
  nav: z.infer<typeof nav>;
  sections: Sections;
}

function missingTargets(site: Linked): (string | number)[][] {
  const sectionIds = new Set(site.sections.map((section) => section.id));
  const missing: (string | number)[][] = [];
  const check = (target: string | undefined, path: (string | number)[]) => {
    if (target !== undefined && !sectionIds.has(target)) missing.push([...path, 'targetSectionId']);
  };
  check(site.nav.button.targetSectionId, ['nav', 'button']);
  site.nav.links.forEach((link, index) => {
    check(link.targetSectionId, ['nav', 'links', index]);
  });
  site.sections.forEach((section, sectionIndex) => {
    section.free.forEach((element, elementIndex) => {
      if (element.kind !== 'botao') return;
      check(element.targetSectionId, ['sections', sectionIndex, 'free', elementIndex]);
    });
    if (section.type !== 'pricing') return;
    section.items.forEach((plan, itemIndex) => {
      check(plan.button.targetSectionId, ['sections', sectionIndex, 'items', itemIndex, 'button']);
    });
  });
  return missing;
}

export const SITE_VERSION = 6;

export const siteSchema = z
  .strictObject({
    schemaVersion: z.literal(SITE_VERSION),
    meta: z.strictObject({
      title: line(1, LIMITS.metaTitle),
      description: line(0, LIMITS.metaDescription),
      ogImage: imageKey.optional(),
      favicon: imageKey.optional(),
      noindex: z.boolean().optional(),
      goals: goalsSchema.optional(),
      vibe: vibeSchema.optional(),
    }),
    theme,
    nav,
    sections: SECTION_RULES.reduce(
      (schema, [rule, message]) => schema.refine(rule, message),
      z.array(sectionSchema).max(LIMITS.sections),
    ),
    apps,
    i18n,
    translations: translations.optional(),
    customStyles,
  })
  .superRefine((site, context) => {
    for (const path of missingTargets(site)) {
      context.addIssue({ code: 'custom', path, message: 'points to a missing section' });
    }
    for (const path of missingStyles(site)) {
      context.addIssue({ code: 'custom', path, message: 'points to a missing style' });
    }
    for (const path of missingAppSections(site)) {
      context.addIssue({ code: 'custom', path, message: 'points to a missing section' });
    }
    for (const path of misplacedTranslations(site)) {
      context.addIssue({
        code: 'custom',
        path,
        message: 'is not a language of the translation app',
      });
    }
  });

export type Site = z.infer<typeof siteSchema>;

export const siteRulesHold = (site: Site) =>
  site.sections.length <= LIMITS.sections &&
  SECTION_RULES.every(([rule]) => rule(site.sections)) &&
  missingTargets(site).length === 0 &&
  missingStyles(site).length === 0 &&
  missingAppSections(site).length === 0 &&
  misplacedTranslations(site).length === 0;

export const isPublishedSection = (site: Pick<Site, 'apps'>, section: Site['sections'][number]) =>
  !section.hidden && !isDeadAppSection(site.apps, section);

export const hasVisibleSection = (site: Site) =>
  site.sections.some((section) => isPublishedSection(site, section));

function imageKeysOf(site: Site): string[] {
  const sections = site.sections.flatMap((section) => [
    section.background.type === 'imagem' ? section.background.imageKey : undefined,
    ...(section.type === 'before_after'
      ? [section.content.beforeImage?.key, section.content.afterImage?.key]
      : []),
    ...(section.type === 'testimonials' ? section.items.map((item) => item.photo) : []),
    ...section.free.map((element) => (element.kind === 'imagem' ? element.image?.key : undefined)),
  ]);
  const keys = [site.meta.ogImage, site.meta.favicon, site.nav.logo.imageKey, ...sections];
  return keys.filter((key) => key !== undefined);
}

export function ownsImageKeys(site: Site, siteId: string): boolean {
  const prefixes = [imagePrefix(siteId), publicImagePrefix(siteId)];
  return imageKeysOf(site).every((key) => prefixes.some((prefix) => key.startsWith(prefix)));
}

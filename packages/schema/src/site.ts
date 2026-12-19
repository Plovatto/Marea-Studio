import { z } from 'zod';
import { imagePrefix } from './address.ts';
import { imageKey, line, uniqueIds } from './fields.ts';
import { i18n } from './i18n.ts';
import { LIMITS } from './limits.ts';
import { nav } from './nav.ts';
import { sectionSchema } from './section.ts';
import { theme } from './theme.ts';

const noCustomStyles = z.array(z.never()).max(0);

export const siteSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    meta: z.strictObject({
      title: line(1, LIMITS.metaTitle),
      description: line(0, LIMITS.metaDescription),
      ogImage: imageKey.optional(),
      favicon: imageKey.optional(),
    }),
    theme,
    nav,
    sections: z
      .array(sectionSchema)
      .max(LIMITS.sections)
      .refine(uniqueIds, 'repeats an id')
      .refine(
        (sections) =>
          sections.filter((section) => section.background.type === 'mare').length <=
          LIMITS.mareSections,
        'too many animated backgrounds',
      )
      .refine(
        (sections) =>
          sections.reduce((total, section) => total + section.free.length, 0) <= LIMITS.freePerSite,
        'has too many free elements',
      ),
    apps: z.strictObject({}),
    i18n,
    customStyles: z.strictObject({ buttons: noCustomStyles, cards: noCustomStyles }),
  })
  .superRefine((site, context) => {
    const sectionIds = new Set(site.sections.map((section) => section.id));
    const check = (target: string | undefined, path: (string | number)[]) => {
      if (target !== undefined && !sectionIds.has(target)) {
        context.addIssue({
          code: 'custom',
          path: [...path, 'targetSectionId'],
          message: 'points to a missing section',
        });
      }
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
        check(plan.button.targetSectionId, [
          'sections',
          sectionIndex,
          'items',
          itemIndex,
          'button',
        ]);
      });
    });
  });

export type Site = z.infer<typeof siteSchema>;

export const hasVisibleSection = (site: Site) => site.sections.some((section) => !section.hidden);

function imageKeysOf(site: Site): string[] {
  const sections = site.sections.flatMap((section) => [
    section.background.type === 'imagem' ? section.background.imageKey : undefined,
    ...(section.type === 'before_after'
      ? [section.content.beforeImage?.key, section.content.afterImage?.key]
      : []),
    ...section.free.map((element) => (element.kind === 'imagem' ? element.image?.key : undefined)),
  ]);
  const keys = [site.meta.ogImage, site.meta.favicon, site.nav.logo.imageKey, ...sections];
  return keys.filter((key) => key !== undefined);
}

export function ownsImageKeys(site: Site, siteId: string): boolean {
  const prefix = imagePrefix(siteId);
  return imageKeysOf(site).every((key) => key.startsWith(prefix));
}

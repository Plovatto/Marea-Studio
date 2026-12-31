import type { HostedAppId } from '@marea/schema';
import { z } from 'zod';

const publishedApp = z.object({
  enabled: z.boolean(),
  config: z.object({ sectionId: z.string() }),
});

export const publishedSectionShape = {
  id: z.string(),
  type: z.string(),
  hidden: z.boolean(),
  hide: z.object({ itens: z.boolean().optional() }),
};

const publishedSite = z.object({
  apps: z.record(z.string(), z.unknown()),
  sections: z.array(
    z.object({
      ...publishedSectionShape,
      items: z.unknown().optional(),
      content: z.unknown().optional(),
    }),
  ),
});

export function publishedHost(
  source: unknown,
  app: HostedAppId,
  type: string,
  requireEnabled: boolean,
) {
  const site = publishedSite.safeParse(source);
  if (!site.success) return undefined;
  const entry = publishedApp.safeParse(site.data.apps[app]);
  if (!entry.success || (requireEnabled && !entry.data.enabled)) return undefined;
  const section = site.data.sections.find(({ id }) => id === entry.data.config.sectionId);
  if (section?.type !== type || section.hidden || section.hide.itens === true) return undefined;
  return section;
}

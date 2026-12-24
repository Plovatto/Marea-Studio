import type { Goal, Site, Vibe } from '@marea/schema';

export interface Purpose {
  goals: readonly Goal[];
  vibe?: Vibe | undefined;
}

export const purposeOf = ({ meta }: Pick<Site, 'meta'>): Purpose => ({
  goals: meta.goals ?? [],
  vibe: meta.vibe,
});

export function setPurpose(site: Site, purpose: Purpose): Site {
  const meta = { ...site.meta };
  delete meta.goals;
  delete meta.vibe;
  if (purpose.goals.length > 0) meta.goals = [...purpose.goals];
  if (purpose.vibe !== undefined) meta.vibe = purpose.vibe;
  return { ...site, meta };
}

export const withoutPurpose = (site: Site) => setPurpose(site, { goals: [] });

import type { Site } from '@marea/schema';

export function firstOn(site: Pick<Site, 'sections'>, device: 'pc' | 'cel') {
  const hidden = device === 'pc' ? 'cel' : 'pc';
  return site.sections.find((section) => !section.hidden && section.showOn !== hidden);
}

import type { Site } from '@marea/schema';

export type Section = Site['sections'][number];

export type SectionLink = Pick<Section, 'id' | 'type' | 'hidden' | 'showOn'>;

export interface BlockSite {
  theme: Site['theme'];
  sections: readonly SectionLink[];
  apps?: Site['apps'];
}

export interface BlockProps<Type extends Section['type']> {
  section: Extract<Section, { type: Type }>;
  site: BlockSite;
}

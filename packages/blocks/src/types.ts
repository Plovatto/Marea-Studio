import type { Site } from '@marea/schema';

export type Section = Site['sections'][number];

export interface BlockProps<Type extends Section['type']> {
  section: Extract<Section, { type: Type }>;
  site: Site;
}

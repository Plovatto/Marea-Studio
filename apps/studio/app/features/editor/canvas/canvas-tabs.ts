import type { AnimationPart } from '@marea/schema';
import type { SectionTab } from '../move/index.ts';

export interface CanvasTabs {
  onSelect: (id: string | null) => void;
  onTab: (sectionId: string, tab: SectionTab, part?: AnimationPart) => void;
  onPick: (sectionId: string, tab: SectionTab, part: AnimationPart | undefined) => void;
}

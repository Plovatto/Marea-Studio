import { placedIn } from './decoration-layer.tsx';
import { decorationInks } from './decoration-draw.ts';
import { drawnOpacities, opaqueTextGrounds } from './decoration-legible.ts';
import { sectionPalette } from './colors.ts';
import type { BlockSite, Section } from './types.ts';

export type DecorationReach = 'full' | 'dimmed' | 'hidden';

const reachOf = (stored: number, drawn: number): DecorationReach => {
  if (drawn <= 0) return 'hidden';
  return drawn < stored ? 'dimmed' : 'full';
};

export function decorationReach(
  section: Section,
  above: Section | undefined,
  theme: BlockSite['theme'],
): Record<string, DecorationReach> {
  const { accent, accent2, pageBg } = theme;
  const list = placedIn(section.decorations, above?.decorations);
  const drawn = drawnOpacities(
    opaqueTextGrounds(section, theme),
    list.map((placed) => placed.entry),
    sectionPalette(section.background, pageBg, accent),
    decorationInks({ accent, accent2, pageBg }),
  );
  return Object.fromEntries(
    list.flatMap((placed, index) =>
      placed.half === 'end'
        ? []
        : [[placed.entry.id, reachOf(placed.entry.opacity, drawn[index] ?? 0)] as const],
    ),
  );
}

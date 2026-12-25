import type { Decoration } from '@marea/schema';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { decorationInks, drawDecoration, type DecorationInks } from './decoration-draw.ts';
import { legibleOpacities, type Reading } from './decoration-legible.ts';
import type { Variables } from './theme.ts';
import type { BlockSite, Section } from './types.ts';

const SEAM = 'between';

type Half = 'start' | 'end';

interface Placed {
  entry: Decoration;
  half: Half | undefined;
}

const whole = (entry: Decoration): Placed => ({
  entry,
  half: entry.anchor === SEAM ? 'start' : undefined,
});

const lower = (entry: Decoration): Placed => ({ entry, half: 'end' });

const seamsOf = (section: Section | undefined) =>
  section?.decorations?.filter((entry) => entry.anchor === SEAM) ?? [];

const placedIn = (section: Section, above: Section | undefined): Placed[] => [
  ...(section.decorations ?? []).map(whole),
  ...seamsOf(above).map(lower),
];

export const hasPlaced = (section: Section, above: Section | undefined) =>
  (section.decorations?.length ?? 0) > 0 || seamsOf(above).length > 0;

function DecorationView({
  placed: { entry, half },
  opacity,
  inks,
}: Readonly<{ placed: Placed; opacity: number; inks: DecorationInks }>) {
  const host = useRef<HTMLDivElement>(null);
  const scope = half === 'end' ? `${entry.id}-end` : entry.id;
  useLayoutEffect(() => {
    const drawn = drawDecoration(entry.art, scope, inks);
    host.current?.replaceChildren(...(drawn ? [drawn] : []));
  }, [entry.art, scope, inks]);
  const style: Variables = {
    '--mb-deco-w': `${String(entry.size)}%`,
    '--mb-deco-rot': `${String(entry.rotation)}deg`,
    opacity: opacity / 100,
  };
  return (
    <div
      ref={host}
      className="mb-deco"
      aria-hidden="true"
      data-anchor={entry.anchor}
      data-half={half}
      style={style}
    />
  );
}

export function SectionDecorations({
  section,
  above,
  theme,
  reading,
}: Readonly<{
  section: Section;
  above: Section | undefined;
  theme: BlockSite['theme'];
  reading: Reading;
}>) {
  const { accent, accent2, pageBg } = theme;
  const inks = useMemo(
    () => decorationInks({ accent, accent2, pageBg }),
    [accent, accent2, pageBg],
  );
  const list = placedIn(section, above);
  const opacities = legibleOpacities(
    list.map((placed) => placed.entry),
    reading,
    inks,
  );
  return list.map((placed, index) => (
    <DecorationView
      key={`${placed.entry.id}-${placed.half ?? 'whole'}`}
      placed={placed}
      opacity={opacities[index] ?? 0}
      inks={inks}
    />
  ));
}

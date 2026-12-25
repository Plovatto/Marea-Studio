import type { Decoration } from '@marea/schema';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { decorationInks, drawDecoration, type DecorationInks } from './decoration-draw.ts';
import type { Variables } from './theme.ts';
import type { BlockSite, Section } from './types.ts';

const SEAM = 'between';

const anchored = (section: Section) =>
  section.decorations?.filter((entry) => entry.anchor !== SEAM) ?? [];

const seamed = (section: Section) =>
  section.decorations?.filter((entry) => entry.anchor === SEAM) ?? [];

export const hasAnchored = (section: Section) => anchored(section).length > 0;

function DecorationView({ entry, inks }: Readonly<{ entry: Decoration; inks: DecorationInks }>) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const drawn = drawDecoration(entry.art, entry.id, inks);
    host.current?.replaceChildren(...(drawn ? [drawn] : []));
  }, [entry.art, entry.id, inks]);
  const style: Variables = {
    '--mb-deco-w': `${String(entry.size)}%`,
    '--mb-deco-rot': `${String(entry.rotation)}deg`,
    opacity: entry.opacity / 100,
  };
  return (
    <div
      ref={host}
      className="mb-deco"
      aria-hidden="true"
      data-anchor={entry.anchor}
      style={style}
    />
  );
}

function Decorations({
  entries,
  theme,
}: Readonly<{ entries: readonly Decoration[]; theme: BlockSite['theme'] }>) {
  const { accent, accent2, pageBg } = theme;
  const inks = useMemo(
    () => decorationInks({ accent, accent2, pageBg }),
    [accent, accent2, pageBg],
  );
  return entries.map((entry) => <DecorationView key={entry.id} entry={entry} inks={inks} />);
}

export function SectionDecorations({
  section,
  theme,
}: Readonly<{ section: Section; theme: BlockSite['theme'] }>) {
  const entries = anchored(section);
  return entries.length > 0 ? <Decorations entries={entries} theme={theme} /> : null;
}

export function SeamDecorations({
  section,
  theme,
}: Readonly<{ section: Section; theme: BlockSite['theme'] }>) {
  const entries = seamed(section);
  return entries.length > 0 ? (
    <div className="mb-seam" aria-hidden="true">
      <Decorations entries={entries} theme={theme} />
    </div>
  ) : null;
}

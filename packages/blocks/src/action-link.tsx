import type { Site } from '@marea/schema';
import type { ReactNode } from 'react';
import { useMarks, type Mark } from './marks.tsx';
import type { BlockSite, Section, SectionLink } from './types.ts';

function findReachable(
  site: BlockSite,
  matches: (entry: SectionLink) => boolean,
  from?: SectionLink,
): SectionLink | undefined {
  const open = site.sections.filter((entry) => matches(entry) && !entry.hidden);
  if (!from) return open.find((entry) => entry.showOn === 'todos') ?? open[0];
  return open.find((entry) => entry.showOn === 'todos' || entry.showOn === from.showOn);
}

const reachable = (site: BlockSite, from: SectionLink, matches: (entry: SectionLink) => boolean) =>
  findReachable(site, matches, from)?.id;

export function navTarget(site: BlockSite, targetId: string | undefined) {
  return findReachable(site, (entry) =>
    targetId === undefined ? entry.type === 'cta' : entry.id === targetId,
  );
}

export function scrollTarget(site: BlockSite, from: SectionLink, type: Section['type']) {
  return reachable(site, from, (entry) => entry.type === type);
}

export function buttonTarget(site: BlockSite, from: SectionLink, targetId: string | undefined) {
  return targetId
    ? reachable(site, from, (entry) => entry.id === targetId)
    : scrollTarget(site, from, 'cta');
}

export function ActionRow({ mark, children }: Readonly<{ mark: Mark; children: ReactNode }>) {
  const marks = useMarks(mark);
  return (
    <div className="mb-actions" {...marks}>
      {children}
    </div>
  );
}

interface ActionLinkProps {
  text: string | undefined;
  target: string | undefined;
  look: Site['theme']['button'] | 'secundario';
  theme: Site['theme'];
  arrow?: boolean;
  mark?: Mark;
}

export function ActionLink({
  text,
  target,
  look,
  theme,
  arrow = false,
  mark,
}: Readonly<ActionLinkProps>) {
  const marks = useMarks(mark);
  if (!text || !target) return null;
  return (
    <a
      className="mb-button"
      href={`#${target}`}
      data-style={look}
      data-size={theme.buttonSize}
      data-upper={theme.buttonUpper}
      {...marks}
    >
      {text}
      {arrow ? <span aria-hidden="true">→</span> : null}
    </a>
  );
}

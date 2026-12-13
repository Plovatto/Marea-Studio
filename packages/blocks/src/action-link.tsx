import type { Site } from '@marea/schema';
import type { Section } from './types.ts';

function reachable(site: Site, from: Section, matches: (entry: Section) => boolean) {
  return site.sections.find(
    (entry) =>
      matches(entry) && !entry.hidden && (entry.showOn === 'todos' || entry.showOn === from.showOn),
  )?.id;
}

export function scrollTarget(site: Site, from: Section, type: Section['type']) {
  return reachable(site, from, (entry) => entry.type === type);
}

export function buttonTarget(site: Site, from: Section, targetId: string | undefined) {
  return targetId
    ? reachable(site, from, (entry) => entry.id === targetId)
    : scrollTarget(site, from, 'cta');
}

interface ActionLinkProps {
  text: string | undefined;
  target: string | undefined;
  look: Site['theme']['button'] | 'secundario';
  theme: Site['theme'];
  arrow?: boolean;
}

export function ActionLink({
  text,
  target,
  look,
  theme,
  arrow = false,
}: Readonly<ActionLinkProps>) {
  if (!text || !target) return null;
  return (
    <a
      className="mb-button"
      href={`#${target}`}
      data-style={look}
      data-size={theme.buttonSize}
      data-upper={theme.buttonUpper}
    >
      {text}
      {arrow ? <span aria-hidden="true">→</span> : null}
    </a>
  );
}

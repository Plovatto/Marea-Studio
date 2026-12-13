import type { Site } from '@marea/schema';
import type { Section } from './types.ts';

export function scrollTarget(site: Site, from: Section, type: Section['type']) {
  return site.sections.find(
    (entry) =>
      entry.type === type &&
      !entry.hidden &&
      (entry.showOn === 'todos' || entry.showOn === from.showOn),
  )?.id;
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

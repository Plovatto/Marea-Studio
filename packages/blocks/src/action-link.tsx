import type { Offset, Site } from '@marea/schema';
import type { MouseEvent, ReactNode } from 'react';
import { useMarks, type Mark } from './marks.tsx';
import { moved } from './offsets.ts';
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

interface ActionRowProps {
  mark: Mark;
  offset?: Offset | undefined;
  children: ReactNode;
}

export function ActionRow({ mark, offset, children }: Readonly<ActionRowProps>) {
  const marks = useMarks(mark);
  return (
    <div className="mb-actions" {...marks} {...moved(offset)}>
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
  size?: Site['theme']['buttonSize'];
  mark?: Mark;
  still?: boolean;
  onPress?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
  submit?: boolean;
  disabled?: boolean;
  stat?: string;
}

function tagOf(still: boolean, pressable: boolean) {
  if (pressable) return 'button';
  return still ? 'span' : 'a';
}

export function ActionLink({
  text,
  target,
  look,
  theme,
  arrow = false,
  size = theme.buttonSize,
  mark,
  still = false,
  onPress,
  submit = false,
  disabled = false,
  stat,
}: Readonly<ActionLinkProps>) {
  const marks = useMarks(mark);
  const pressable = onPress !== undefined || submit;
  if (!text || (!target && !still && !pressable)) return null;
  const Tag = tagOf(still, pressable);
  const type = submit ? 'submit' : 'button';
  return (
    <Tag
      className="mb-button"
      href={still || pressable ? undefined : `#${target ?? ''}`}
      {...(pressable ? { type, disabled } : {})}
      onClick={onPress}
      data-style={look}
      data-size={size}
      data-upper={theme.buttonUpper}
      data-stat={stat}
      {...marks}
    >
      {text}
      {arrow ? <span aria-hidden="true">→</span> : null}
    </Tag>
  );
}

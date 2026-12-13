import type { Site } from '@marea/schema';
import type { ReactNode } from 'react';
import { sectionPalette } from './colors.ts';
import type { Variables } from './theme.ts';
import type { Section } from './types.ts';

const DIVIDER_PATHS = {
  onda: 'M0 30 C 200 70 400 0 600 30 S 1000 60 1200 24 V60 H0Z',
  diagonal: 'M0 60 L1200 0 V60 H0Z',
} as const;

interface SectionFrameProps {
  section: Section;
  next: Section | undefined;
  theme: Site['theme'];
  align: Section['align'];
  children: ReactNode;
}

export function SectionFrame({
  section,
  next,
  theme,
  align,
  children,
}: Readonly<SectionFrameProps>) {
  const palette = sectionPalette(section.background, theme.pageBg, theme.accent);
  const divider = next && section.divider !== 'none' ? section.divider : undefined;
  const style: Variables = {
    background: palette.background,
    '--mb-fg': palette.fg,
    '--mb-muted': palette.muted,
    '--mb-surface': palette.surface,
    '--mb-tint': palette.tint,
    '--mb-accent-text': palette.accentText,
    '--mb-border': palette.border,
  };
  return (
    <section
      id={section.id}
      className="mb-section"
      style={style}
      data-type={section.type}
      data-variant={section.variant}
      data-show={section.showOn}
      data-padding={section.padding}
      data-align={align}
      data-divider={divider}
    >
      <div className="mb-inner">{children}</div>
      {next && divider ? (
        <svg
          className="mb-divider"
          aria-hidden="true"
          viewBox="0 0 1200 60"
          preserveAspectRatio="none"
        >
          <path
            d={DIVIDER_PATHS[divider]}
            fill={sectionPalette(next.background, theme.pageBg, theme.accent).edge}
          />
        </svg>
      ) : null}
    </section>
  );
}

import { useRef, type ReactNode } from 'react';
import { mareOverlay, sectionPalette } from './colors.ts';
import { hasPlaced, SectionDecorations } from './decoration-layer.tsx';
import { useLook } from './section-looks.ts';
import { FreeLayer } from './free-layer.tsx';
import { MareLayer } from './mare-layer.tsx';
import { sectionMotion } from './motion.ts';
import { PhotoLayer } from './photo-layer.tsx';
import { animatesStyle } from './style-match.ts';
import { useStyleRules } from './style-sheet.ts';
import { paletteVariables } from './theme.ts';
import type { BlockSite, Section } from './types.ts';
import { usePointerFollow, useReveal } from './use-motion.ts';

const DIVIDER_PATHS = {
  onda: 'M0 30 C 200 70 400 0 600 30 S 1000 60 1200 24 V60 H0Z',
  diagonal: 'M0 60 L1200 0 V60 H0Z',
} as const;

interface SectionFrameProps {
  section: Section;
  next: Section | undefined;
  above: Section | undefined;
  site: BlockSite;
  align: Section['align'];
  lead: { pc: boolean; cel: boolean };
  selected?: boolean;
  styleCss?: string;
  children: ReactNode;
}

export function SectionFrame({
  section,
  next,
  above,
  site,
  align,
  lead,
  selected = false,
  styleCss = '',
  children,
}: Readonly<SectionFrameProps>) {
  const { theme } = site;
  const palette =
    useLook(section.id) ?? sectionPalette(section.background, theme.pageBg, theme.accent);
  const decorated = hasPlaced(section, above);
  const divider = next && section.divider !== 'none' ? section.divider : undefined;
  const frame = useRef<HTMLElement>(null);
  const motion = sectionMotion(section, theme.energy);
  const follow = usePointerFollow(motion.hovers);
  useReveal(frame, motion.moving || animatesStyle(section.style));
  useStyleRules(frame, styleCss);
  return (
    <section
      ref={frame}
      id={section.id}
      className="mb-section"
      style={{ ...paletteVariables(palette), ...motion.style }}
      {...motion.hovers}
      {...follow}
      data-type={section.type}
      data-variant={section.variant}
      data-show={section.showOn}
      data-padding={section.padding}
      data-align={align}
      data-lead-pc={lead.pc || undefined}
      data-lead-cel={lead.cel || undefined}
      data-divider={divider}
      data-selected={selected || undefined}
      data-decorated={decorated || undefined}
    >
      {section.background.type === 'imagem' ? <PhotoLayer background={section.background} /> : null}
      {section.background.type === 'mare' ? (
        <MareLayer
          mare={section.background}
          energy={theme.energy}
          overlay={mareOverlay(section.background, theme.accent)}
        />
      ) : null}
      {decorated ? (
        <SectionDecorations section={section} above={above} theme={theme} reading={palette} />
      ) : null}
      <div className="mb-inner">{children}</div>
      <FreeLayer section={section} site={site} palette={palette} />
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

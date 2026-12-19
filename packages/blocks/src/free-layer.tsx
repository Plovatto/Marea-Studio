import type { ReactNode } from 'react';
import { ActionLink, buttonTarget } from './action-link.tsx';
import { keptOpacity, onColor, readable, type pagePalette } from './colors.ts';
import { useImageSrc } from './images.ts';
import { elementMotion } from './motion.ts';
import type { Variables } from './theme.ts';
import type { BlockSite, Section } from './types.ts';

type Free = Section['free'][number];
type Kind<K extends Free['kind']> = Extract<Free, { kind: K }>;
type Palette = ReturnType<typeof pagePalette>;

const FREE_OPACITY_STEPS = [25, 50, 75, 100] as const satisfies readonly Free['opacity'][];

const LAYER_STEP = 100;

interface Look {
  body: ReactNode;
  data?: Partial<Record<`data-${string}`, string | boolean | undefined>>;
  paint?: Variables;
  ink?: { color: string; fill: string | undefined };
  decorative?: true;
}

const steadyOpacity = (element: Free, palette: Palette, ink: Look['ink']) => {
  if (!ink) return element.opacity;
  const steps = FREE_OPACITY_STEPS.filter((step) => step >= element.opacity);
  return keptOpacity(ink.color, ink.fill, palette.stops, steps);
};

type Picture = NonNullable<Kind<'imagem'>['image']>;

function FreeImage({ image: { key, alt } }: Readonly<{ image: Picture }>) {
  return (
    <img
      className="mb-free-body"
      src={useImageSrc(key)}
      alt={alt}
      role={alt ? undefined : 'presentation'}
      loading="lazy"
      decoding="async"
    />
  );
}

function textLook(element: Kind<'texto'>, palette: Palette): Look {
  const color = element.color ? readable(element.color, palette.stops) : palette.fg;
  return {
    body: <p className="mb-free-body">{element.text}</p>,
    data: { 'data-size': element.size, 'data-font': element.font, 'data-weight': element.weight },
    paint: element.color ? { color } : {},
    ink: { color, fill: undefined },
  };
}

function badgeLook(element: Kind<'selo'>, accent: string): Look {
  const fill = element.color ?? accent;
  const color = onColor(fill);
  return {
    body: <span className="mb-free-body">{element.text}</span>,
    data: { 'data-spin': element.spin || undefined },
    paint: element.color ? { '--mb-free-fill': fill, '--mb-free-ink': color } : {},
    ink: { color, fill },
  };
}

const hoverOf = (element: Kind<'imagem' | 'botao'>) => {
  const hover = element.animation?.hover;
  return { 'data-hover': hover === 'nenhum' ? undefined : hover };
};

const tint = (color: string | undefined): Variables => (color ? { '--mb-free-fill': color } : {});

function look(element: Free, section: Section, site: BlockSite, palette: Palette): Look | null {
  switch (element.kind) {
    case 'imagem':
      if (!element.image) return null;
      return {
        body: <FreeImage image={element.image} />,
        data: { 'data-corners': element.corners, 'data-frame': element.frame, ...hoverOf(element) },
      };
    case 'texto':
      return textLook(element, palette);
    case 'botao': {
      const target = buttonTarget(site, section, element.targetSectionId);
      if (!target) return null;
      return {
        body: (
          <span className="mb-free-body">
            <ActionLink
              text={element.text}
              target={target}
              look={site.theme.button}
              theme={site.theme}
              size={element.size}
            />
          </span>
        ),
        data: hoverOf(element),
      };
    }
    case 'selo':
      return badgeLook(element, site.theme.accent);
    case 'forma':
      return {
        body: <span className="mb-free-body" />,
        data: { 'data-shape': element.shape, 'data-halo': element.glow || undefined },
        paint: tint(element.color),
        decorative: true,
      };
    case 'estrela':
      return {
        body: <span className="mb-free-body" />,
        data: { 'data-spin': element.spin || undefined },
        paint: tint(element.color),
        decorative: true,
      };
  }
}

interface FreeBoxProps {
  element: Free;
  layer: number;
  section: Section;
  site: BlockSite;
  palette: Palette;
}

function FreeBox({ element, layer, section, site, palette }: Readonly<FreeBoxProps>) {
  const drawn = look(element, section, site, palette);
  if (!drawn) return null;
  const opacity = element.kind === 'botao' ? 100 : steadyOpacity(element, palette, drawn.ink);
  const style: Variables = {
    '--mb-free-x': `${String(element.x / 10)}%`,
    '--mb-free-w': `${String(element.w)}px`,
    top: `${String(element.y)}px`,
    zIndex: layer,
    ...elementMotion(element.animation, site.theme.energy),
    ...drawn.paint,
  };
  if (element.rot !== 0) style['--mb-free-rot'] = `${String(element.rot)}deg`;
  if (opacity !== 100) style['--mb-free-opacity'] = String(opacity / 100);
  return (
    <div
      className="mb-free"
      data-kind={element.kind}
      data-glow={element.animation?.loop === 'brilhar' || undefined}
      aria-hidden={drawn.decorative}
      {...drawn.data}
      style={style}
    >
      {drawn.body}
    </div>
  );
}

const readingOrder = (free: readonly Free[]) =>
  free
    .map((element, index) => ({ element, index }))
    .toSorted(
      (first, second) =>
        first.element.y - second.element.y ||
        first.element.x - second.element.x ||
        first.index - second.index,
    );

interface FreeLayerProps {
  section: Section;
  site: BlockSite;
  palette: Palette;
}

export function FreeLayer({ section, site, palette }: Readonly<FreeLayerProps>) {
  if (section.free.length === 0) return null;
  return (
    <div className="mb-free-layer">
      {readingOrder(section.free).map(({ element, index }) => (
        <FreeBox
          key={element.id}
          element={element}
          layer={element.z * LAYER_STEP + index}
          section={section}
          site={site}
          palette={palette}
        />
      ))}
    </div>
  );
}

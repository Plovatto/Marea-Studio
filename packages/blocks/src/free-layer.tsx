import { useContext, type ReactNode } from 'react';
import { ActionLink, buttonTarget } from './action-link.tsx';
import { keptInk, onColor, readable, type pagePalette } from './colors.ts';
import { FREE_IMAGE_WIDTH, PHONE_QUERY, SMALL_IMAGE_WIDTH } from './image-src.ts';
import { useImageSrc, useSmallImageSrc } from './images.ts';
import { MarksContext, type FreeView, type PickedFree } from './marks.tsx';
import { elementMotion } from './motion.ts';
import type { Variables } from './theme.ts';
import type { BlockSite, Section } from './types.ts';

type Free = Section['free'][number];
type Kind<K extends Free['kind']> = Extract<Free, { kind: K }>;
type Palette = ReturnType<typeof pagePalette>;

const FREE_OPACITY_STEPS = [25, 50, 75, 100] as const satisfies readonly Free['opacity'][];

const LAYER_STEP = 100;

const BREATH_LOW = 0.65;

const PHONE_FREE_SLOT = SMALL_IMAGE_WIDTH / 3;

interface Look {
  body: ReactNode;
  data?: Partial<Record<`data-${string}`, string | boolean | undefined>>;
  paint?: Variables;
  ink?: { color: string; fill: string | undefined; property: 'color' | '--mb-free-ink' };
  decorative?: true;
}

interface Editing {
  view: FreeView;
  tabbable: boolean;
  picked: PickedFree | null;
}

function steadyInk(element: Free, palette: Palette, ink: Look['ink']) {
  if (!ink || element.kind === 'botao') {
    return { opacity: element.kind === 'botao' ? 100 : element.opacity, ink: {}, breathes: true };
  }
  const steps = FREE_OPACITY_STEPS.filter((step) => step >= element.opacity);
  const keep = (dim: number) => keptInk(ink.color, ink.fill, palette.stops, steps, dim);
  const breathing = element.animation?.loop === 'respirar' ? keep(BREATH_LOW) : undefined;
  const kept = breathing ?? keep(1) ?? { ink: ink.color, opacity: 100 };
  const paint: Variables = kept.ink === ink.color ? {} : { [ink.property]: kept.ink };
  return { opacity: kept.opacity, ink: paint, breathes: breathing !== undefined };
}

function calmed(animation: Free['animation'], breathes: boolean) {
  if (breathes || animation?.loop !== 'respirar') return animation;
  return { ...animation, loop: 'nenhuma' as const };
}

type Picture = NonNullable<Kind<'imagem'>['image']>;

function FreeImage({ image: { key, alt } }: Readonly<{ image: Picture }>) {
  const src = useImageSrc(key);
  const small = useSmallImageSrc(key);
  return (
    <img
      className="mb-free-body"
      src={src}
      srcSet={
        small === undefined
          ? undefined
          : `${small} ${String(SMALL_IMAGE_WIDTH)}w, ${src} ${String(FREE_IMAGE_WIDTH)}w`
      }
      sizes={
        small === undefined
          ? undefined
          : `${PHONE_QUERY} ${String(PHONE_FREE_SLOT)}px, ${String(FREE_IMAGE_WIDTH)}px`
      }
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
    ink: { color, fill: undefined, property: 'color' },
  };
}

function badgeLook(element: Kind<'selo'>, accent: string): Look {
  const fill = element.color ?? accent;
  const color = onColor(fill);
  return {
    body: <span className="mb-free-body">{element.text}</span>,
    data: { 'data-spin': element.spin || undefined },
    paint: element.color ? { '--mb-free-fill': fill, '--mb-free-ink': color } : {},
    ink: { color, fill, property: '--mb-free-ink' },
  };
}

const hoverOf = (element: Kind<'imagem' | 'botao'>) => {
  const hover = element.animation?.hover;
  return { 'data-hover': hover === 'nenhum' ? undefined : hover };
};

const tint = (color: string | undefined): Variables => (color ? { '--mb-free-fill': color } : {});

function imageLook(element: Kind<'imagem'>, editing: Editing | undefined): Look | null {
  const data = {
    'data-corners': element.corners,
    'data-frame': element.frame,
    ...hoverOf(element),
  };
  if (element.image) return { body: <FreeImage image={element.image} />, data };
  if (!editing) return null;
  return {
    body: <span className="mb-free-body mb-free-empty">{editing.view.emptyImage}</span>,
    data,
  };
}

function look(
  element: Free,
  section: Section,
  site: BlockSite,
  palette: Palette,
  editing: Editing | undefined,
): Look | null {
  switch (element.kind) {
    case 'imagem':
      return imageLook(element, editing);
    case 'texto':
      return textLook(element, palette);
    case 'botao': {
      const target = buttonTarget(site, section, element.targetSectionId);
      if (!target && !editing) return null;
      return {
        body: (
          <span className="mb-free-body">
            <ActionLink
              text={element.text}
              target={target}
              look={site.theme.button}
              theme={site.theme}
              size={element.size}
              still={editing !== undefined}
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
  editing: Editing | undefined;
}

const pickedState = (picked: PickedFree | null, id: string) => {
  if (picked?.id !== id) return undefined;
  return picked.editing ? 'editing' : 'true';
};

function editorMarks(element: Free, editing: Editing | undefined, decorative: true | undefined) {
  if (!editing) return { 'aria-hidden': decorative };
  return {
    'data-free-id': element.id,
    'data-free-picked': pickedState(editing.picked, element.id),
    role: 'button',
    'aria-label': editing.view.label(element),
    'aria-describedby': editing.tabbable ? editing.view.hintId : undefined,
    tabIndex: editing.tabbable ? 0 : undefined,
  };
}

function FreeBox({ element, layer, section, site, palette, editing }: Readonly<FreeBoxProps>) {
  const drawn = look(element, section, site, palette, editing);
  if (!drawn) return null;
  const kept = steadyInk(element, palette, drawn.ink);
  const place: Variables = {
    '--mb-free-x': `${String(element.x / 10)}%`,
    '--mb-free-w': `${String(element.w)}px`,
    '--mb-free-y': `${String(element.y)}px`,
    zIndex: layer,
  };
  const style: Variables = {
    ...elementMotion(calmed(element.animation, kept.breathes), site.theme.energy),
    ...drawn.paint,
    ...kept.ink,
  };
  const { opacity } = kept;
  if (element.rot !== 0) style['--mb-free-rot'] = `${String(element.rot)}deg`;
  if (opacity !== 100) style['--mb-free-opacity'] = String(opacity / 100);
  return (
    <div className="mb-free-slot" data-safe={element.kind === 'botao' || undefined} style={place}>
      <div
        className="mb-free"
        data-kind={element.kind}
        data-glow={element.animation?.loop === 'brilhar' || undefined}
        {...editorMarks(element, editing, drawn.decorative)}
        {...drawn.data}
        style={style}
      >
        {drawn.body}
      </div>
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
  const marks = useContext(MarksContext);
  if (section.free.length === 0) return null;
  const editing = marks?.free
    ? { view: marks.free, tabbable: marks.tabbable, picked: marks.freePicked ?? null }
    : undefined;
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
          editing={editing}
        />
      ))}
    </div>
  );
}

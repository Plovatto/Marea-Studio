import { chosenStyle } from '@marea/schema/values';
import type { CustomStyle, Site } from '@marea/schema';
import { gradientEnd, mix, onColor, readable } from './colors.ts';
import type { Variables } from './theme.ts';

const GRADIENT_STOPS = [0, 0.25, 0.5, 0.75, 1];

const MUTED_WEIGHT = 0.35;

interface Paint {
  bg?: string;
  grounds: readonly string[];
  ink: string;
}

function painted(style: CustomStyle, fallback: string | undefined): Paint | undefined {
  const { gradient } = style;
  if (gradient !== undefined) {
    const ink = readable(style.text ?? onColor(gradient.from), [gradient.from]);
    const end = gradientEnd(gradient.from, gradient.to, ink);
    const bg =
      gradient.angle === 'radial'
        ? `radial-gradient(circle, ${gradient.from}, ${end})`
        : `linear-gradient(${String(gradient.angle)}deg, ${gradient.from}, ${end})`;
    return { bg, grounds: GRADIENT_STOPS.map((at) => mix(gradient.from, end, at)), ink };
  }
  if (style.fill !== undefined) {
    return {
      bg: style.fill,
      grounds: [style.fill],
      ink: readable(style.text ?? onColor(style.fill), [style.fill]),
    };
  }
  if (style.text === undefined || fallback === undefined) return undefined;
  return { grounds: [fallback], ink: readable(style.text, [fallback]) };
}

function shadows({ shadow, glow }: CustomStyle): string | undefined {
  const layers = [
    shadow &&
      `0 ${String(shadow.y)}px ${String(shadow.blur)}px color-mix(in srgb, ${shadow.color} ${String(shadow.opacity)}%, transparent)`,
    glow && `0 0 ${String(glow.size)}px ${glow.color}`,
  ].filter((layer) => layer !== undefined);
  return layers.length === 0 ? undefined : layers.join(', ');
}

function cardInks(paint: Paint | undefined, accent: string): Record<string, string> {
  if (paint === undefined) return {};
  const [ground = paint.ink] = paint.grounds;
  return {
    muted: readable(mix(paint.ink, ground, MUTED_WEIGHT), paint.grounds),
    accent: readable(accent, paint.grounds),
  };
}

function styleVariables(
  prefix: 'cb' | 'cc',
  style: CustomStyle,
  paint: Paint | undefined,
  inks: Record<string, string> = {},
): Variables {
  const values: Record<string, string | undefined> = {
    bg: paint?.bg,
    fg: paint?.ink,
    ...inks,
    border: style.border && `${String(style.border.width)}px solid ${style.border.color}`,
    radius: style.radius === undefined ? undefined : `${String(style.radius)}px`,
    shadow: shadows(style),
  };
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [`--mb-${prefix}-${key}`, value]),
  );
}

export function customInks(site: Pick<Site, 'theme' | 'customStyles'>) {
  const button = chosenStyle(site, 'buttons');
  const card = chosenStyle(site, 'cards');
  const buttonPaint = button && painted(button, site.theme.accent);
  const cardPaint = card && painted(card, undefined);
  const inks = cardInks(cardPaint, site.theme.accent);
  return {
    cardFills: cardPaint?.grounds ?? [],
    button: buttonPaint ? [{ ink: buttonPaint.ink, grounds: buttonPaint.grounds }] : [],
    card: cardPaint
      ? [cardPaint.ink, inks.muted, inks.accent]
          .filter((ink) => ink !== undefined)
          .map((ink) => ({ ink, grounds: cardPaint.grounds }))
      : [],
  };
}

export function customLooks(site: Pick<Site, 'theme' | 'customStyles'>) {
  const button = chosenStyle(site, 'buttons');
  const card = chosenStyle(site, 'cards');
  const cardPaint = card && painted(card, undefined);
  return {
    variables: {
      ...(button && styleVariables('cb', button, painted(button, site.theme.accent))),
      ...(card && styleVariables('cc', card, cardPaint, cardInks(cardPaint, site.theme.accent))),
    },
    attributes: {
      'data-custom-button': button && (button.animation ?? 'parado'),
      'data-custom-card': card && (card.animation ?? 'parado'),
      'data-custom-card-ink': cardPaint && 'on',
    },
  };
}

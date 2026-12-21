import { chosenStyle, type CustomStyle, type Site } from '@marea/schema';
import { onColor } from './colors.ts';
import type { Variables } from './theme.ts';

function paint(style: CustomStyle): string | undefined {
  const { gradient } = style;
  if (gradient === undefined) return style.fill;
  return gradient.angle === 'radial'
    ? `radial-gradient(circle, ${gradient.from}, ${gradient.to})`
    : `linear-gradient(${String(gradient.angle)}deg, ${gradient.from}, ${gradient.to})`;
}

function ink(style: CustomStyle): string | undefined {
  if (style.text !== undefined) return style.text;
  const base = style.gradient?.from ?? style.fill;
  return base === undefined ? undefined : onColor(base);
}

function shadows({ shadow, glow }: CustomStyle): string | undefined {
  const layers = [
    shadow &&
      `0 ${String(shadow.y)}px ${String(shadow.blur)}px color-mix(in srgb, ${shadow.color} ${String(shadow.opacity)}%, transparent)`,
    glow && `0 0 ${String(glow.size)}px ${glow.color}`,
  ].filter((layer) => layer !== undefined);
  return layers.length === 0 ? undefined : layers.join(', ');
}

function styleVariables(prefix: 'cb' | 'cc', style: CustomStyle): Variables {
  const values = {
    bg: paint(style),
    fg: ink(style),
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

export function customLooks(site: Pick<Site, 'theme' | 'customStyles'>) {
  const button = chosenStyle(site, 'buttons');
  const card = chosenStyle(site, 'cards');
  return {
    variables: {
      ...(button && styleVariables('cb', button)),
      ...(card && styleVariables('cc', card)),
    },
    attributes: {
      'data-custom-button': button && (button.animation ?? 'parado'),
      'data-custom-card': card && (card.animation ?? 'parado'),
    },
  };
}

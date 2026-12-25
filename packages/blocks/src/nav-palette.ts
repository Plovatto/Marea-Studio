import type { Site } from '@marea/schema';
import { contrast, mix, pagePalette, readable, sectionPalette } from './colors.ts';
import type { Looks } from './section-looks.ts';
import { paletteColors, type Variables } from './theme.ts';
import type { Section } from './types.ts';

type Palette = ReturnType<typeof pagePalette>;
type Style = Site['nav']['style'];

const WHITE = '#FFFFFF';
const BLACK = '#000000';
const TEXT_CONTRAST = 4.5;
const DIMMED = 0.85;
const TINT = 0.14;
const BLUR = 14;

interface Overlay {
  color: string;
  alpha: number;
}

const isLight = (fg: string) => contrast(fg, BLACK) > contrast(fg, WHITE);

const rgba = ({ color, alpha }: Overlay) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) =>
    Number.parseInt(color.slice(start, start + 2), 16),
  );
  return `rgba(${String(red)},${String(green)},${String(blue)},${String(alpha)})`;
};

function overlayFor(style: Style, lightText: boolean): Overlay | undefined {
  if (style === 'vidro') {
    return lightText ? { color: '#0B0B10', alpha: 0.5 } : { color: WHITE, alpha: 0.7 };
  }
  if (style === 'flutuante') {
    return lightText ? { color: '#14141C', alpha: 0.75 } : { color: WHITE, alpha: 0.85 };
  }
  return undefined;
}

const paletteOf = (section: Section, site: Site, looks: Looks): Palette =>
  looks.get(section.id) ?? sectionPalette(section.background, site.theme.pageBg, site.theme.accent);

function basePalette(site: Site, first: Section | undefined, looks: Looks): Palette {
  const { theme, nav } = site;
  const page = pagePalette(theme.pageBg, theme.accent);
  if (nav.style === 'colorido') {
    return sectionPalette({ type: 'cor', color: theme.accent }, theme.pageBg, theme.accent);
  }
  if (nav.style === 'solido' || nav.style === 'flutuante') return page;
  return first ? paletteOf(first, site, looks) : page;
}

export function navPalette(site: Site, first: Section | undefined, looks: Looks) {
  const { theme, nav } = site;
  const palette = basePalette(site, first, looks);
  const behind = first ? paletteOf(first, site, looks) : pagePalette(theme.pageBg, theme.accent);
  const overlay = overlayFor(nav.style, isLight(palette.fg));
  const beneath = nav.style === 'solido' || nav.style === 'colorido' ? palette.stops : behind.stops;
  const backdrops = overlay
    ? [...beneath.map((stop) => mix(stop, overlay.color, overlay.alpha)), palette.edge]
    : [...beneath];
  const tinted = backdrops.map((backdrop) => mix(backdrop, palette.fg, TINT));
  const withTints = readable(palette.fg, [...backdrops, ...tinted]);
  const fg = backdrops.every((backdrop) => contrast(withTints, backdrop) >= TEXT_CONTRAST)
    ? withTints
    : readable(palette.fg, backdrops);
  const dims = backdrops.every(
    (backdrop) => contrast(mix(backdrop, fg, DIMMED), backdrop) >= TEXT_CONTRAST,
  );
  return { palette: { ...palette, fg }, fg, backdrops, overlay, dim: dims ? DIMMED : 1 };
}

function deviceVariables(site: Site, first: Section | undefined, looks: Looks): Variables {
  const { nav } = site;
  const { palette, fg, overlay, dim } = navPalette(site, first, looks);
  const seeThrough = nav.style === 'vidro' || nav.style === 'flutuante';
  const edge = isLight(fg) ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.15)';
  const line = isLight(fg) ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.12)';
  const solid = nav.style === 'solido' || nav.style === 'colorido';
  const flat = solid ? palette.edge : 'transparent';
  return {
    ...paletteColors(palette),
    '--mb-nav-bg': overlay ? rgba(overlay) : flat,
    '--mb-nav-fg': fg,
    '--mb-nav-blur': seeThrough ? `${String(BLUR)}px` : '0px',
    '--mb-nav-line': nav.style === 'linha' ? `1px solid ${line}` : 'none',
    '--mb-nav-edge': edge,
    '--mb-nav-menu': palette.edge,
    '--mb-nav-dim': dim,
  };
}

const suffixed = (variables: Variables, suffix: string) =>
  Object.fromEntries(Object.entries(variables).map(([key, value]) => [`${key}-${suffix}`, value]));

export const announcementOn = ({ nav }: Pick<Site, 'nav'>) =>
  nav.announcement.on && nav.announcement.text !== '';

export function firstOn(site: Site, device: 'pc' | 'cel') {
  const hidden = device === 'pc' ? 'cel' : 'pc';
  return site.sections.find((section) => !section.hidden && section.showOn !== hidden);
}

export function navVariables(site: Site, looks: Looks): Variables {
  return {
    background: 'transparent',
    ...suffixed(deviceVariables(site, firstOn(site, 'pc'), looks), 'd'),
    ...suffixed(deviceVariables(site, firstOn(site, 'cel'), looks), 'm'),
  };
}

import type { Site } from '@marea/schema';

type Background = Site['sections'][number]['background'];

const DARK_PAGE = 0.4;
const DARK_SECTION = 0.35;
const LIGHT_ACCENT = 0.4;
const NEARLY_WHITE = 0.93;

function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export const onAccent = (accent: string) =>
  luminance(accent) > LIGHT_ACCENT ? '#0B0B10' : '#FFFFFF';

function pageSurface(pageBg: string, light: number) {
  if (light < DARK_PAGE) return `color-mix(in oklab,${pageBg} 88%,#ffffff)`;
  return light > NEARLY_WHITE ? `color-mix(in oklab,${pageBg} 95%,#000000)` : '#FFFFFF';
}

export function pagePalette(pageBg: string) {
  const light = luminance(pageBg);
  const dark = light < DARK_PAGE;
  return {
    background: pageBg,
    edge: pageBg,
    fg: dark ? '#F4F2EE' : '#16151A',
    muted: dark ? '#ABA9B5' : '#5E5C66',
    surface: pageSurface(pageBg, light),
    border: dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.09)',
  };
}

function paintedPalette(background: string, edge: string, dark: boolean) {
  return {
    background,
    edge,
    fg: dark ? '#F7F5F2' : '#16151A',
    muted: dark ? 'rgba(247,245,242,.84)' : 'rgba(22,21,26,.74)',
    surface: dark ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.6)',
    border: dark ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.1)',
  };
}

export function sectionPalette(background: Background, pageBg: string) {
  if (background.type === 'tema') return pagePalette(pageBg);
  if (background.type === 'cor') {
    const { color } = background;
    return paintedPalette(color, color, luminance(color) < DARK_SECTION);
  }
  const { from, to, angle } = background;
  const gradient =
    angle === 'radial'
      ? `radial-gradient(circle at 30% 20%,${from},${to})`
      : `linear-gradient(${String(angle)}deg,${from},${to})`;
  return paintedPalette(gradient, from, (luminance(from) + luminance(to)) / 2 < DARK_SECTION);
}

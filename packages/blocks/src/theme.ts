import type { Site } from '@marea/schema';
import type { CSSProperties } from 'react';
import { gradientEnd, keepsText, mix, onColor, pagePalette, prefersLight } from './colors.ts';

const TITLE_SCALE = { p: 0.82, m: 1, g: 1.16, gg: 1.32 } as const;

const fontStack = (name: string) => `'${name}', var(--marea-cjk, system-ui, sans-serif)`;

export type Variables = CSSProperties & Partial<Record<`--mb-${string}`, string | number>>;

export function paletteColors(palette: ReturnType<typeof pagePalette>): Variables {
  return {
    '--mb-fg': palette.fg,
    '--mb-muted': palette.muted,
    '--mb-surface': palette.surface,
    '--mb-tint': palette.tint,
    '--mb-accent-text': palette.accentText,
    '--mb-border': palette.border,
  };
}

const WHITE = '#FFFFFF';
const DARK_PAPER = '#1C1B25';
const SHINE = 0.35;
const SHINE_COLOR = 'rgb(255 255 255 / 35%)';

function cardLight(palette: ReturnType<typeof pagePalette>) {
  const paper = prefersLight(palette.fg) ? WHITE : DARK_PAPER;
  const lit = [...palette.stops, palette.surface, palette.tint].every((background) =>
    keepsText(palette, mix(background, WHITE, SHINE)),
  );
  return {
    '--mb-paper': keepsText(palette, paper) ? paper : palette.surface,
    '--mb-shine': lit ? SHINE_COLOR : 'transparent',
  };
}

export function paletteVariables(palette: ReturnType<typeof pagePalette>): Variables {
  return {
    background: palette.background,
    color: palette.fg,
    ...paletteColors(palette),
    ...cardLight(palette),
  };
}

export function themeVariables(theme: Site['theme']): Variables {
  const onAccent = onColor(theme.accent);
  return {
    '--mb-accent': theme.accent,
    '--mb-accent2': theme.accent2,
    '--mb-accent2-fill': gradientEnd(theme.accent, theme.accent2, onAccent),
    '--mb-on-accent': onAccent,
    '--mb-font-heading': fontStack(theme.fontHeading),
    '--mb-font-body': fontStack(theme.fontBody),
    '--mb-heading-weight': theme.headingWeight,
    '--mb-radius': `${String(theme.radius)}px`,
    '--mb-title-scale': TITLE_SCALE[theme.titleSize],
  };
}

const pageStyles = new WeakMap<Site['theme'], Variables>();

export function pageStyle(theme: Site['theme']): Variables {
  const known = pageStyles.get(theme);
  if (known) return known;
  const page = pagePalette(theme.pageBg, theme.accent);
  const style = { ...themeVariables(theme), background: page.background, color: page.fg };
  pageStyles.set(theme, style);
  return style;
}

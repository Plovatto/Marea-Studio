import type { Site } from '@marea/schema';
import type { CSSProperties } from 'react';
import { gradientEnd, onColor, type pagePalette } from './colors.ts';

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

export function paletteVariables(palette: ReturnType<typeof pagePalette>): Variables {
  return { background: palette.background, color: palette.fg, ...paletteColors(palette) };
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

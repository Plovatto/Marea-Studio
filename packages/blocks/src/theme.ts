import type { Site } from '@marea/schema';
import type { CSSProperties } from 'react';
import { onAccent } from './colors.ts';

const TITLE_SCALE = { p: 0.82, m: 1, g: 1.16, gg: 1.32 } as const;

const fontStack = (name: string) => `'${name}', var(--marea-cjk, system-ui, sans-serif)`;

export type Variables = CSSProperties & Partial<Record<`--mb-${string}`, string | number>>;

export const themeVariables = (theme: Site['theme']): Variables => ({
  '--mb-accent': theme.accent,
  '--mb-accent2': theme.accent2,
  '--mb-on-accent': onAccent(theme.accent),
  '--mb-font-heading': fontStack(theme.fontHeading),
  '--mb-font-body': fontStack(theme.fontBody),
  '--mb-heading-weight': theme.headingWeight,
  '--mb-radius': `${String(theme.radius)}px`,
  '--mb-title-scale': TITLE_SCALE[theme.titleSize],
});

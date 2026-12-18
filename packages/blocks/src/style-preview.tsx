import type { Site } from '@marea/schema';
import { pagePalette } from './colors.ts';
import { paletteVariables, themeVariables } from './theme.ts';

type Theme = Site['theme'];

const FRAME = {
  display: 'grid',
  placeItems: 'center',
  minHeight: 80,
  height: '100%',
  overflow: 'hidden',
  borderRadius: 6,
  padding: 8,
} as const;

const line = (width: string, opacity: number) => ({
  width,
  opacity,
  height: 6,
  borderRadius: 999,
  background: 'currentColor',
});

const button = (theme: Theme, label: string) => (
  <span
    className="mb-button"
    data-style={theme.button}
    data-size={theme.buttonSize}
    data-upper={theme.buttonUpper}
  >
    {label}
  </span>
);

const PARTS = {
  button: (theme: Theme) => button(theme, 'Aa'),
  card: (theme: Theme) => (
    <span className="mb-card" data-style={theme.card} style={{ width: '100%', padding: 16 }}>
      <span style={line('66%', 1)} />
      <span style={line('100%', 0.4)} />
    </span>
  ),
  page: (theme: Theme) => (
    <>
      <span className="mb-title" style={{ fontSize: 28 }}>
        Aa
      </span>
      {button(theme, '→')}
    </>
  ),
};

export function StylePreview({
  theme,
  part,
}: Readonly<{ theme: Theme; part: keyof typeof PARTS }>) {
  const palette = pagePalette(theme.pageBg, theme.accent);
  return (
    <span
      className="mb-site"
      style={{ ...FRAME, ...themeVariables(theme), ...paletteVariables(palette) }}
    >
      {PARTS[part](theme)}
    </span>
  );
}

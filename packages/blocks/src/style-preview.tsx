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

export function StylePreview({ theme, part }: Readonly<{ theme: Theme; part: 'button' | 'card' }>) {
  const palette = pagePalette(theme.pageBg, theme.accent);
  return (
    <span
      className="mb-site"
      style={{ ...FRAME, ...themeVariables(theme), ...paletteVariables(palette) }}
    >
      {part === 'button' ? (
        <span
          className="mb-button"
          data-style={theme.button}
          data-size={theme.buttonSize}
          data-upper={theme.buttonUpper}
        >
          Aa
        </span>
      ) : (
        <span className="mb-card" data-style={theme.card} style={{ width: '100%', padding: 16 }}>
          <span style={line('66%', 1)} />
          <span style={line('100%', 0.4)} />
        </span>
      )}
    </span>
  );
}

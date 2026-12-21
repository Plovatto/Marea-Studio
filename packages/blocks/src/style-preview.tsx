import type { Site } from '@marea/schema';
import type { CSSProperties } from 'react';
import { pagePalette } from './colors.ts';
import { customLooks } from './custom-style.ts';
import { paletteVariables, themeVariables, type Variables } from './theme.ts';

type Theme = Site['theme'];

interface PreviewText {
  readonly title?: string;
  readonly body?: string;
  readonly action?: string;
}

const STAGE = {
  overflow: 'hidden',
  borderRadius: 8,
} as const;

const pill = (theme: Theme, label: string, extra?: CSSProperties) => (
  <span
    className="mb-button"
    data-style={theme.button}
    data-size="p"
    data-upper={false}
    style={{ minHeight: 32, padding: '0 14px', fontSize: 12, pointerEvents: 'none', ...extra }}
  >
    {label}
  </span>
);

const line = (width: string, height: number, background: string, opacity: number) => ({
  display: 'block',
  width,
  height,
  borderRadius: 2,
  background,
  opacity,
});

const FRAMES = {
  page: {
    ...STAGE,
    height: 64,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 12px',
  },
  button: { ...STAGE, height: 58, display: 'grid', placeItems: 'center' },
  card: { ...STAGE, height: 64, display: 'grid', placeItems: 'center', padding: 8 },
  colors: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 6,
    padding: 14,
    borderRadius: 12,
    border: '1px solid var(--marea-line)',
  },
} as const satisfies Record<string, CSSProperties>;

const PARTS = {
  page: (theme: Theme) => (
    <>
      <span className="mb-title" style={{ fontSize: 28, lineHeight: 1 }}>
        Aa
      </span>
      <span
        style={{
          width: 34,
          height: 16,
          borderRadius: Math.min(theme.radius, 8),
          background: theme.accent,
        }}
      />
    </>
  ),
  button: (theme: Theme, text: PreviewText) => pill(theme, text.action ?? 'Aa'),
  card: (theme: Theme) => {
    const style: Variables = {
      '--mb-radius': `${String(Math.min(theme.radius, 10))}px`,
      width: '100%',
      height: '100%',
      padding: 8,
      gap: 5,
    };
    return (
      <span className="mb-card" data-style={theme.card} style={style}>
        <span style={line('70%', 5, 'var(--mb-fg)', 0.8)} />
        <span style={line('45%', 4, 'var(--mb-muted)', 1)} />
      </span>
    );
  },
  colors: (theme: Theme, text: PreviewText) => (
    <>
      <span className="mb-title" style={{ fontSize: 22, lineHeight: 1.2 }}>
        {text.title}
      </span>
      <span style={{ fontSize: 12.5, color: 'var(--mb-muted)' }}>{text.body}</span>
      {pill(theme, text.action ?? 'Aa', { marginTop: 4 })}
    </>
  ),
};

export function StylePreview({
  theme,
  part,
  text = {},
  own,
}: Readonly<{
  theme: Theme;
  part: keyof typeof PARTS;
  text?: PreviewText;
  own?: Site['customStyles'];
}>) {
  const palette = pagePalette(theme.pageBg, theme.accent);
  const custom = own && customLooks({ theme, customStyles: own });
  return (
    <span
      className="mb-site"
      {...custom?.attributes}
      style={{
        ...FRAMES[part],
        ...themeVariables(theme),
        ...paletteVariables(palette),
        ...custom?.variables,
      }}
    >
      {PARTS[part](theme, text)}
    </span>
  );
}

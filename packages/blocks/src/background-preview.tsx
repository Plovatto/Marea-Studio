import type { Site } from '@marea/schema';
import { previewPaint } from './colors.ts';

interface BackgroundPreviewProps {
  background: Site['sections'][number]['background'];
  theme: Site['theme'];
  framed?: boolean;
}

export function BackgroundPreview({
  background,
  theme,
  framed = true,
}: Readonly<BackgroundPreviewProps>) {
  return (
    <span
      className="block"
      style={{
        height: framed ? 34 : 30,
        borderRadius: 7,
        border: framed ? '1px solid rgba(0,0,0,.06)' : undefined,
        background: previewPaint(background, theme.pageBg, theme.accent),
      }}
    />
  );
}

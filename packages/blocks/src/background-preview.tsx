import type { Site } from '@marea/schema';
import { use } from 'react';
import { previewPaint } from './colors.ts';
import { imageSrc } from './image-src.ts';
import { ImageOrigin, ImageRoot, photoLayers } from './images.ts';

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
  const root = use(ImageRoot);
  const origin = use(ImageOrigin);
  const paint = previewPaint(background, theme.pageBg, theme.accent);
  return (
    <span
      className="block"
      style={{
        height: framed ? 34 : 30,
        borderRadius: 7,
        border: framed ? '1px solid rgba(0,0,0,.06)' : undefined,
        background:
          background.type === 'imagem'
            ? `${photoLayers(imageSrc(root, origin, background.imageKey), background.overlay)} center/cover no-repeat,${paint}`
            : paint,
      }}
    />
  );
}

import type { CSSProperties } from 'react';
import { photoLayers, useImageSrc, useSmallImageSrc, type Photo } from './images.ts';

export function PhotoLayer({ background }: Readonly<{ background: Photo }>) {
  const src = useImageSrc(background.imageKey);
  const small = useSmallImageSrc(background.imageKey);
  const style: CSSProperties & Record<'--mb-photo-phone', string | undefined> = {
    backgroundImage: photoLayers(src, background.overlay),
    '--mb-photo-phone': small === undefined ? undefined : photoLayers(small, background.overlay),
  };
  return (
    <span
      className="mb-photo"
      aria-hidden="true"
      data-effect={background.effect}
      data-phone={small === undefined ? undefined : ''}
      style={style}
    />
  );
}

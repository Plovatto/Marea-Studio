import { photoLayers, useImageSrc, type Photo } from './images.ts';

export function PhotoLayer({ background }: Readonly<{ background: Photo }>) {
  const src = useImageSrc(background.imageKey);
  return (
    <span
      className="mb-photo"
      aria-hidden="true"
      data-effect={background.effect}
      style={{ backgroundImage: photoLayers(src, background.overlay) }}
    />
  );
}

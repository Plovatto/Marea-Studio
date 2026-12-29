import type { Site } from '@marea/schema';
import { createContext, use } from 'react';
import { IMAGE_ROOT, imageSrc, smallImageSrc } from './image-src.ts';

export type Photo = Extract<Site['sections'][number]['background'], { type: 'imagem' }>;

export const ImageRoot = createContext(IMAGE_ROOT);

export function useImageSrc(key: string) {
  return imageSrc(use(ImageRoot), key);
}

export function useSmallImageSrc(key: string) {
  return smallImageSrc(use(ImageRoot), key);
}

export function photoLayers(src: string, overlay: Photo['overlay']) {
  const shade = `rgba(0,0,0,${String(overlay / 100)})`;
  return `linear-gradient(${shade},${shade}),url("${src}")`;
}

import type { Site } from '@marea/schema';
import { createContext, use } from 'react';

export type Photo = Extract<Site['sections'][number]['background'], { type: 'imagem' }>;

export const ImageRoot = createContext('/_img/');

export const imageSrc = (root: string, key: string) =>
  `${root}${key.slice(key.lastIndexOf('/') + 1)}`;

export function useImageSrc(key: string) {
  return imageSrc(use(ImageRoot), key);
}

export function photoLayers(src: string, overlay: Photo['overlay']) {
  const shade = `rgba(0,0,0,${String(overlay / 100)})`;
  return `linear-gradient(${shade},${shade}),url("${src}")`;
}

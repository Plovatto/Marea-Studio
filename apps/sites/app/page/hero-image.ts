import { IMAGE_ROOT, imageSrc } from '@marea/blocks/image-src';
import type { Site } from '@marea/schema';
import { escapeHtml } from './html.ts';

export function heroImageLink({ sections }: Pick<Site, 'sections'>) {
  const background = sections[0]?.background;
  if (background?.type !== 'imagem') return '';
  const href = escapeHtml(imageSrc(IMAGE_ROOT, background.imageKey));
  return `<link rel="preload" as="image" href="${href}" fetchpriority="high">`;
}

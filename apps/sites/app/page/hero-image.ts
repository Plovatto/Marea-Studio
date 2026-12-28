import { firstOn } from '@marea/blocks/first-on';
import { IMAGE_ROOT, imageSrc } from '@marea/blocks/image-src';
import { imageName, type Site } from '@marea/schema';
import { escapeHtml } from './html.ts';

const MEDIA = { pc: '(width >= 600px)', cel: '(width < 600px)' } as const;

function photoOf(site: Pick<Site, 'sections'>, device: 'pc' | 'cel') {
  const background = firstOn(site, device)?.background;
  if (background?.type !== 'imagem') return undefined;
  const key: unknown = background.imageKey;
  if (typeof key !== 'string') return undefined;
  const name = imageName.safeParse(key.slice(key.lastIndexOf('/') + 1));
  return name.success ? imageSrc(IMAGE_ROOT, name.data) : undefined;
}

const link = (href: string, media?: string) => {
  const mediaAttribute = media === undefined ? '' : ` media="${media}"`;
  return `<link rel="preload" as="image" href="${escapeHtml(href)}"${mediaAttribute} fetchpriority="high">`;
};

export function heroImageLink(site: Pick<Site, 'sections'>) {
  const pc = photoOf(site, 'pc');
  const cel = photoOf(site, 'cel');
  if (pc !== undefined && pc === cel) return link(pc);
  return [
    ...(pc === undefined ? [] : [link(pc, MEDIA.pc)]),
    ...(cel === undefined ? [] : [link(cel, MEDIA.cel)]),
  ].join('');
}

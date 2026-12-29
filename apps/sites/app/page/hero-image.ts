import { firstOn } from '@marea/blocks/first-on';
import { IMAGE_ROOT, imageSrc, PHONE_QUERY, smallImageSrc } from '@marea/blocks/image-src';
import { imageName, type Site } from '@marea/schema';
import { escapeHtml } from './html.ts';

const PC_QUERY = '(width >= 600px)';

interface Photo {
  full: string;
  phone: string;
}

function photoOf(site: Pick<Site, 'sections'>, device: 'pc' | 'cel'): Photo | undefined {
  const background = firstOn(site, device)?.background;
  if (background?.type !== 'imagem') return undefined;
  const key: unknown = background.imageKey;
  if (typeof key !== 'string') return undefined;
  const name = imageName.safeParse(key.slice(key.lastIndexOf('/') + 1));
  if (!name.success) return undefined;
  const phone = smallImageSrc(IMAGE_ROOT, name.data);
  return phone === undefined ? undefined : { full: imageSrc(IMAGE_ROOT, name.data), phone };
}

const link = (href: string, media?: string) => {
  const mediaAttribute = media === undefined ? '' : ` media="${media}"`;
  return `<link rel="preload" as="image" href="${escapeHtml(href)}"${mediaAttribute} fetchpriority="high">`;
};

export function heroImageLink(site: Pick<Site, 'sections'>) {
  const pc = photoOf(site, 'pc');
  const cel = photoOf(site, 'cel');
  return [
    ...(pc === undefined ? [] : [link(pc.full, PC_QUERY)]),
    ...(cel === undefined ? [] : [link(cel.phone, PHONE_QUERY)]),
  ].join('');
}

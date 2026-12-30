import { plainText, siteSchema, type Site } from '@marea/schema';

type Meta = Site['meta'];

function editMeta(site: Site, update: (meta: Meta) => Meta): Site {
  const parsed = siteSchema.safeParse({ ...site, meta: update(site.meta) });
  if (!parsed.success) return site;
  const { meta } = parsed.data;
  return JSON.stringify(meta) === JSON.stringify(site.meta) ? site : { ...site, meta };
}

const without = ({ ogImage, noindex, ...rest }: Meta, drop: 'ogImage' | 'noindex'): Meta => ({
  ...rest,
  ...(drop === 'ogImage' || ogImage === undefined ? {} : { ogImage }),
  ...(drop === 'noindex' || noindex === undefined ? {} : { noindex }),
});

export const setMetaText = (site: Site, key: 'title' | 'description', text: string) =>
  editMeta(site, (meta) => ({ ...meta, [key]: plainText(text, false) }));

export const setNoindex = (site: Site, on: boolean) =>
  editMeta(site, (meta) => (on ? { ...meta, noindex: true } : without(meta, 'noindex')));

export const setShareImage = (site: Site, key: string | undefined) =>
  editMeta(site, (meta) =>
    key === undefined ? without(meta, 'ogImage') : { ...meta, ogImage: key },
  );

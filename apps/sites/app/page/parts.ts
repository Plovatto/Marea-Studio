import { partNamesOf } from '@marea/blocks/part-names';
import type { Site } from '@marea/schema';
import manifest from 'virtual:site-parts';
import { escapeHtml } from './html.ts';

export type PartFiles = ReadonlyMap<string, readonly string[]>;

export const parsePartFiles = (raw: string): PartFiles =>
  new Map(
    raw.split(';').flatMap((entry) => {
      const [name, files] = entry.split('=');
      return name && files ? [[name, files.split(',')] as const] : [];
    }),
  );

const BUILT_PARTS = parsePartFiles(manifest);

export function partLinks(
  site: Pick<Site, 'apps' | 'sections'>,
  directory: string,
  files: PartFiles = BUILT_PARTS,
) {
  const wanted = new Set(partNamesOf(site).flatMap((name) => files.get(name) ?? []));
  return [...wanted]
    .map((file) => `<link rel="modulepreload" href="${escapeHtml(directory + file)}">`)
    .join('');
}

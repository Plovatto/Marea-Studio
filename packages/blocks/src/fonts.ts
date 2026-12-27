import type { Site } from '@marea/schema';
import { faceOf, fontFace, fontId, type Face } from './font-face.ts';

const URLS = import.meta.glob<string>(
  [
    '../node_modules/@fontsource-variable/*/files/*-{latin,latin-ext}-wght-normal.woff2',
    '../node_modules/@fontsource/*/files/*-{latin,latin-ext}-{300,400,600,700,800}-normal.woff2',
  ],
  { eager: true, import: 'default', query: '?url&no-inline' },
);

const FACES = new Map<string, Face[]>();

for (const [path, url] of Object.entries(URLS)) {
  const { id, face } = faceOf(path, url);
  FACES.set(id, [...(FACES.get(id) ?? []), face]);
}

const facesOf = (family: string) => FACES.get(fontId(family)) ?? [];

export function fontStylesheet(families: readonly string[]) {
  return families
    .flatMap((family) => facesOf(family).map((face) => fontFace(family, face)))
    .join('\n');
}

export const themeFontStylesheet = ({
  fontHeading,
  fontBody,
}: Pick<Site['theme'], 'fontHeading' | 'fontBody'>) =>
  fontStylesheet([...new Set([fontHeading, fontBody])]);

export function preloadFont({ fontBody }: Pick<Site['theme'], 'fontBody'>) {
  const latin = facesOf(fontBody).filter((face) => face.subset === 'latin');
  return (latin.find((face) => face.weight === '400') ?? latin[0])?.url;
}

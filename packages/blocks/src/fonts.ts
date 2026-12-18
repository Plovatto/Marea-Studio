import type { Site } from '@marea/schema';

const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';

const URLS = import.meta.glob<string>(
  [
    '../node_modules/@fontsource-variable/*/files/*-{latin,latin-ext}-wght-normal.woff2',
    '../node_modules/@fontsource/*/files/*-{latin,latin-ext}-{300,400,600,700,800}-normal.woff2',
  ],
  { eager: true, import: 'default', query: '?url&no-inline' },
);

const FILE = /\/([^/]+)\/files\/.+-(latin|latin-ext)-(wght|\d+)-normal\.woff2$/;
const VARIABLE_WEIGHTS = '1 1000';

interface Face {
  weight: string;
  subset: string;
  url: string;
}

const FACES = new Map<string, Face[]>();

for (const [path, url] of Object.entries(URLS)) {
  const [, id = '', subset = '', weight = ''] = FILE.exec(path) ?? [];
  const face = { weight: weight === 'wght' ? VARIABLE_WEIGHTS : weight, subset, url };
  FACES.set(id, [...(FACES.get(id) ?? []), face]);
}

const facesOf = (family: string) => FACES.get(family.toLowerCase().replaceAll(' ', '-')) ?? [];

const fontFace = (family: string, { weight, subset, url }: Face) =>
  `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${weight};src:url('${url}') format('woff2');unicode-range:${subset === 'latin' ? LATIN : LATIN_EXT}}`;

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

export function siteFamilies({ theme, nav }: Pick<Site, 'theme' | 'nav'>) {
  const logoFamily = nav.logo.font === 'mao' ? ['Caveat'] : [];
  return [...new Set([theme.fontHeading, theme.fontBody, ...logoFamily])];
}

export function preloadFont({ fontBody }: Pick<Site['theme'], 'fontBody'>) {
  const latin = facesOf(fontBody).filter((face) => face.subset === 'latin');
  return (latin.find((face) => face.weight === '400') ?? latin[0])?.url;
}

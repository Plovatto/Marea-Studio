import bebasLatin from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url&no-inline';
import bebasExt from '@fontsource/bebas-neue/files/bebas-neue-latin-ext-400-normal.woff2?url&no-inline';
import instrumentLatin from '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2?url&no-inline';
import instrumentExt from '@fontsource/instrument-serif/files/instrument-serif-latin-ext-400-normal.woff2?url&no-inline';
import poppins300 from '@fontsource/poppins/files/poppins-latin-300-normal.woff2?url&no-inline';
import poppins400 from '@fontsource/poppins/files/poppins-latin-400-normal.woff2?url&no-inline';
import poppins600 from '@fontsource/poppins/files/poppins-latin-600-normal.woff2?url&no-inline';
import poppins800 from '@fontsource/poppins/files/poppins-latin-800-normal.woff2?url&no-inline';
import poppinsExt300 from '@fontsource/poppins/files/poppins-latin-ext-300-normal.woff2?url&no-inline';
import poppinsExt400 from '@fontsource/poppins/files/poppins-latin-ext-400-normal.woff2?url&no-inline';
import poppinsExt600 from '@fontsource/poppins/files/poppins-latin-ext-600-normal.woff2?url&no-inline';
import poppinsExt800 from '@fontsource/poppins/files/poppins-latin-ext-800-normal.woff2?url&no-inline';
import caveatExt from '@fontsource-variable/caveat/files/caveat-latin-ext-wght-normal.woff2?url&no-inline';
import caveatLatin from '@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2?url&no-inline';
import dmSansExt from '@fontsource-variable/dm-sans/files/dm-sans-latin-ext-wght-normal.woff2?url&no-inline';
import dmSansLatin from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url&no-inline';
import figtreeExt from '@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal.woff2?url&no-inline';
import figtreeLatin from '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2?url&no-inline';
import frauncesExt from '@fontsource-variable/fraunces/files/fraunces-latin-ext-wght-normal.woff2?url&no-inline';
import frauncesLatin from '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url&no-inline';
import interExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url&no-inline';
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url&no-inline';
import loraExt from '@fontsource-variable/lora/files/lora-latin-ext-wght-normal.woff2?url&no-inline';
import loraLatin from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?url&no-inline';
import playfairExt from '@fontsource-variable/playfair-display/files/playfair-display-latin-ext-wght-normal.woff2?url&no-inline';
import playfairLatin from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2?url&no-inline';
import spaceExt from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-ext-wght-normal.woff2?url&no-inline';
import spaceLatin from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url&no-inline';
import syneExt from '@fontsource-variable/syne/files/syne-latin-ext-wght-normal.woff2?url&no-inline';
import syneLatin from '@fontsource-variable/syne/files/syne-latin-wght-normal.woff2?url&no-inline';
import type { Site } from '@marea/schema';

const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';

interface Cut {
  weight: string;
  latin: string;
  ext: string;
}

const cut = (weight: string, latin: string, ext: string): Cut => ({ weight, latin, ext });

const FILES = {
  Inter: [cut('100 900', interLatin, interExt)],
  'Space Grotesk': [cut('300 700', spaceLatin, spaceExt)],
  Figtree: [cut('300 900', figtreeLatin, figtreeExt)],
  'DM Sans': [cut('100 1000', dmSansLatin, dmSansExt)],
  Poppins: [
    cut('400', poppins400, poppinsExt400),
    cut('300', poppins300, poppinsExt300),
    cut('600', poppins600, poppinsExt600),
    cut('800', poppins800, poppinsExt800),
  ],
  Fraunces: [cut('100 900', frauncesLatin, frauncesExt)],
  'Playfair Display': [cut('400 900', playfairLatin, playfairExt)],
  Lora: [cut('400 700', loraLatin, loraExt)],
  'Instrument Serif': [cut('400', instrumentLatin, instrumentExt)],
  Syne: [cut('400 800', syneLatin, syneExt)],
  'Bebas Neue': [cut('400', bebasLatin, bebasExt)],
  Caveat: [cut('400 700', caveatLatin, caveatExt)],
} as const;

export const FONT_CHOICES: readonly string[] = Object.keys(FILES);

const cutsOf = (family: string): readonly Cut[] =>
  Object.hasOwn(FILES, family) ? FILES[family as keyof typeof FILES] : [];

const face = (family: string, weight: string, url: string, range: string) =>
  `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${weight};src:url('${url}') format('woff2');unicode-range:${range}}`;

export function fontStylesheet(families: readonly string[]) {
  return families
    .flatMap((family) =>
      cutsOf(family).flatMap(({ weight, latin, ext }) => [
        face(family, weight, latin, LATIN),
        face(family, weight, ext, LATIN_EXT),
      ]),
    )
    .join('\n');
}

export const themeFontStylesheet = ({
  fontHeading,
  fontBody,
}: Pick<Site['theme'], 'fontHeading' | 'fontBody'>) =>
  fontStylesheet([...new Set([fontHeading, fontBody])]);

export const preloadFont = ({ fontBody }: Pick<Site['theme'], 'fontBody'>) =>
  cutsOf(fontBody)[0]?.latin;

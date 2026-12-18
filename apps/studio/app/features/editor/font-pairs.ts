import type { FONTS, Site } from '@marea/schema';

type Font = (typeof FONTS)[number];

interface FontPair {
  readonly key: string;
  readonly heading: Font;
  readonly body: Font;
  readonly weight: Site['theme']['headingWeight'];
}

export const FONT_PAIRS = [
  { key: 'pairElegant', heading: 'Instrument Serif', body: 'Inter', weight: 400 },
  { key: 'pairModern', heading: 'Space Grotesk', body: 'Inter', weight: 600 },
  { key: 'pairBold', heading: 'Syne', body: 'Manrope', weight: 600 },
  { key: 'pairClassic', heading: 'Fraunces', body: 'Inter', weight: 600 },
  { key: 'pairLuxury', heading: 'Cormorant Garamond', body: 'Montserrat', weight: 400 },
  { key: 'pairTech', heading: 'Orbitron', body: 'Space Grotesk', weight: 600 },
  { key: 'pairFun', heading: 'Fredoka', body: 'Nunito', weight: 600 },
  { key: 'pairEditorial', heading: 'Newsreader', body: 'Work Sans', weight: 400 },
  { key: 'pairImpact', heading: 'Anton', body: 'Barlow', weight: 400 },
  { key: 'pairHandmade', heading: 'Caveat', body: 'Karla', weight: 600 },
  { key: 'pairRetro', heading: 'Abril Fatface', body: 'Lora', weight: 400 },
  { key: 'pairMinimal', heading: 'Inter', body: 'Inter', weight: 600 },
] as const satisfies readonly FontPair[];

import type { sectionPalette } from '../src/colors.ts';
import { styles } from './styles-source.ts';

export { styles };

export const hostile = '<script>x()</script>';

export const mediaBlock = (query: string) => {
  const start = styles.indexOf(query);
  return start === -1 ? '' : styles.slice(start, styles.indexOf('\n}\n', start));
};

type Background = Parameters<typeof sectionPalette>[0];

const PAGES = ['#FFFFFF', '#000000', '#777777', '#FFF9B0', '#0B0B10', '#0D1F2B'];
const ACCENTS = ['#FFF9B0', '#000000', '#777777', '#FFFFFF', '#0E6E78', '#FF0000'];
export const BACKGROUNDS: Background[] = [
  { type: 'tema' },
  { type: 'cor', color: '#000000' },
  { type: 'cor', color: '#777777' },
  { type: 'cor', color: '#FFF9B0' },
  { type: 'degrade', from: '#0E6E78', to: '#FFFFFF', angle: 90 },
  { type: 'efeito', pattern: 'pontos' },
];

export const PAGE_ACCENTS = PAGES.flatMap((pageBg) =>
  ACCENTS.map((accent) => [pageBg, accent] as const),
);

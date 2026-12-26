import { followTheme } from '@marea/effects';
import { releaseOwnStyles, sameOwnStyles, type Site } from '@marea/schema';

type Theme = Site['theme'];

type StyleFields = Pick<
  Theme,
  | 'pageBg'
  | 'accent'
  | 'accent2'
  | 'fontHeading'
  | 'fontBody'
  | 'headingWeight'
  | 'button'
  | 'card'
  | 'radius'
>;

const style = <Id extends string>(
  id: Id,
  [pageBg, accent, accent2]: readonly [string, string, string],
  [fontHeading, fontBody, headingWeight]: readonly [
    Theme['fontHeading'],
    Theme['fontBody'],
    Theme['headingWeight'],
  ],
  [button, card, radius]: readonly [Theme['button'], Theme['card'], Theme['radius']],
) => {
  const theme: StyleFields = {
    pageBg,
    accent,
    accent2,
    fontHeading,
    fontBody,
    headingWeight,
    button,
    card,
    radius,
  };
  return { id, theme };
};

export const READY_STYLES = [
  style(
    'marea',
    ['#0D1F2B', '#0E6E78', '#F3C86E'],
    ['Fraunces', 'Figtree', 600],
    ['solido', 'borda', 14],
  ),
  style(
    'elegantNight',
    ['#0B0B10', '#8B7CFF', '#FF7A3D'],
    ['Instrument Serif', 'Inter', 400],
    ['solido', 'borda', 14],
  ),
  style(
    'paperInk',
    ['#F6F0E6', '#C2410C', '#1F3A5F'],
    ['Fraunces', 'Lora', 600],
    ['sublinhado', 'papel', 6],
  ),
  style(
    'tech',
    ['#05070D', '#22D3EE', '#8B5CF6'],
    ['Space Grotesk', 'Inter', 600],
    ['neon', 'vidro', 14],
  ),
  style(
    'sweet',
    ['#FFF5F8', '#FF5FA2', '#FFB86B'],
    ['Fredoka', 'Nunito', 600],
    ['pilula', 'sombra', 22],
  ),
  style(
    'minimal',
    ['#FFFFFF', '#111111', '#6B7280'],
    ['Inter', 'Inter', 600],
    ['contorno', 'limpo', 0],
  ),
  style(
    'nature',
    ['#F3F7F2', '#2F7D4F', '#E9B949'],
    ['DM Serif Display', 'DM Sans', 400],
    ['suave', 'preenchido', 22],
  ),
  style(
    'impact',
    ['#0A0A0A', '#E5FF3D', '#FF3D7F'],
    ['Anton', 'Barlow', 400],
    ['brutal', 'brutal', 0],
  ),
  style(
    'luxury',
    ['#0E0C0A', '#C8A96A', '#E8DCC0'],
    ['Cormorant Garamond', 'Montserrat', 400],
    ['contorno', 'borda', 0],
  ),
];

export type ReadyStyleId = (typeof READY_STYLES)[number]['id'];

const matches = (theme: Theme, fields: StyleFields) =>
  Object.entries(fields).every(([key, value]) => theme[key as keyof StyleFields] === value);

export const matchingReadyStyle = (theme: Theme) =>
  theme.customButton === undefined && theme.customCard === undefined
    ? READY_STYLES.find((entry) => matches(theme, entry.theme))?.id
    : undefined;

export function applyReadyStyle(site: Site, id: ReadyStyleId): Site {
  const found = READY_STYLES.find((entry) => entry.id === id);
  if (!found) return site;
  const theme = releaseOwnStyles({ ...site.theme, ...found.theme }, found.theme);
  return matches(site.theme, found.theme) && sameOwnStyles(site.theme, theme)
    ? site
    : followTheme(site, theme);
}

const brand = {
  abismo: '#0D1F2B',
  corrente: '#0E6E78',
  mare: '#1A9CA6',
  luar: '#F3C86E',
  espuma: '#F2F6F6',
  branco: '#FFFFFF',
  tinta: '#0D1F24',
  nevoa: '#55696E',
  bordas: '#D5E0E1',
} as const;

export const light = {
  canvas: brand.espuma,
  surface: brand.branco,
  ink: brand.tinta,
  muted: brand.nevoa,
  line: brand.bordas,
  action: brand.corrente,
  'on-action': brand.branco,
} as const;

export type ThemeColors = Record<keyof typeof light, string>;

export const dark: ThemeColors = {
  canvas: brand.abismo,
  surface: '#132A38',
  ink: brand.espuma,
  muted: '#A7BABE',
  line: '#2A4658',
  action: brand.corrente,
  'on-action': brand.branco,
};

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
  cv: '#E4ECEC',
  panel: brand.espuma,
  s2: '#E9F0F0',
  s3: '#EEF3F3',
  'line-strong': '#B8C6C8',
  'text-2': '#2A3C41',
  acbg: '#DCEEEF',
  actx: '#0A5C64',
  dot: '#C9D7D8',
  er: '#B4372F',
} as const;

export type ThemeColors = Record<keyof typeof light, string>;

export const dark: ThemeColors = {
  canvas: brand.abismo,
  surface: '#132A38',
  ink: brand.espuma,
  muted: '#9FB4B8',
  line: '#22404F',
  action: brand.corrente,
  'on-action': brand.branco,
  cv: '#081720',
  panel: brand.abismo,
  s2: '#183344',
  s3: '#1D3B4D',
  'line-strong': '#3A5C6D',
  'text-2': '#DCEBEC',
  acbg: '#0F3B44',
  actx: '#8FD3D9',
  dot: '#17313D',
  er: '#FF9B95',
};

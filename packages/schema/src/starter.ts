interface Target {
  text: string;
  targetSectionId: string;
}

export const STARTER_THEME = {
  pageBg: '#FFFFFF',
  accent: '#0E6E78',
  accent2: '#FF7A3D',
  fontHeading: 'Space Grotesk',
  fontBody: 'Inter',
  headingWeight: 600,
  titleSize: 'm',
  titleCase: 'normal',
  radius: 14,
  button: 'solido',
  card: 'borda',
  buttonSize: 'm',
  buttonUpper: false,
  buttonArrow: true,
  energy: 50,
};

export const starterNav = (brand: string, button: Target, links: Target[]) => ({
  brand,
  button,
  links,
  layout: 'classico',
  style: 'vidro',
  size: 'm',
  linkStyle: 'simples',
  mobile: 'menu',
  showButton: true,
  sticky: true,
  hideOnScroll: false,
  social: [],
  logo: { type: 'icone', icon: 'onda', size: 'm', font: 'titulos' },
  announcement: { on: false, text: '', color: '#0E6E78', closable: true, marquee: false },
});

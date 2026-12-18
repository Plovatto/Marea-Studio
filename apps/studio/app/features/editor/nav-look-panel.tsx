import { createTranslator, studio } from '@marea/i18n';
import { LINK_STYLES, MOBILE_MENUS, NAV_LAYOUTS, NAV_STYLES, type Site } from '@marea/schema';
import { Checkbox, ChoiceGrid, Segmented } from '@marea/ui';
import { SizeSegmented } from './nav-fields.tsx';
import { setNav } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';
import { LayoutPreview, StyleBarPreview } from './nav-previews.tsx';

const t = createTranslator(studio);

type Nav = Site['nav'];

const LAYOUT_KEYS = {
  classico: 'navLayoutClassic',
  esquerda: 'navLayoutLeft',
  centro: 'navLayoutCenter',
  duas: 'navLayoutTwo',
} as const satisfies Record<Nav['layout'], string>;

const STYLE_KEYS = {
  vidro: 'navStyleGlass',
  solido: 'navStyleSolid',
  transparente: 'navStyleTransparent',
  flutuante: 'navStyleFloating',
  linha: 'navStyleLine',
  colorido: 'navStyleColored',
} as const satisfies Record<Nav['style'], string>;

const LINK_KEYS = {
  simples: 'navLinkSimple',
  sublinhado: 'buttonUnderline',
  pilula: 'buttonPill',
  maiusculas: 'navLinkUpper',
} as const satisfies Record<Nav['linkStyle'], string>;

const MOBILE_KEYS = { menu: 'navMobileMenu', links: 'navMobileLinks' } as const;

export function NavLookPanel({ locale, site, change }: Readonly<NavPanelProps>) {
  const { nav } = site;
  const set = (key: keyof Nav, value: unknown) => {
    change((current) => setNav(current, [key], value));
  };
  return (
    <div className="grid content-start gap-5">
      <ChoiceGrid<Nav['layout']>
        label={t(locale, 'navLayout')}
        value={nav.layout}
        options={NAV_LAYOUTS.map((layout) => ({
          value: layout,
          label: t(locale, LAYOUT_KEYS[layout]),
          preview: <LayoutPreview layout={layout} />,
        }))}
        onChange={(value) => {
          set('layout', value);
        }}
      />
      <ChoiceGrid<Nav['style']>
        label={t(locale, 'navStyle')}
        value={nav.style}
        options={NAV_STYLES.map((style) => ({
          value: style,
          label: t(locale, STYLE_KEYS[style]),
          preview: <StyleBarPreview style={style} />,
        }))}
        onChange={(value) => {
          set('style', value);
        }}
      />
      <SizeSegmented
        label={t(locale, 'navSize')}
        value={nav.size}
        labels={{
          p: t(locale, 'navSizeLow'),
          m: t(locale, 'navSizeMid'),
          g: t(locale, 'navSizeHigh'),
        }}
        onChange={(value) => {
          set('size', value);
        }}
      />
      <Segmented<Nav['linkStyle']>
        label={t(locale, 'navLinkStyle')}
        value={nav.linkStyle}
        options={LINK_STYLES.map((style) => ({ value: style, label: t(locale, LINK_KEYS[style]) }))}
        onChange={(value) => {
          set('linkStyle', value);
        }}
      />
      <Segmented<Nav['mobile']>
        label={t(locale, 'navMobile')}
        value={nav.mobile}
        options={MOBILE_MENUS.map((mode) => ({ value: mode, label: t(locale, MOBILE_KEYS[mode]) }))}
        onChange={(value) => {
          set('mobile', value);
        }}
      />
      <Checkbox
        label={t(locale, 'navShowButton')}
        checked={nav.showButton}
        onChange={(checked) => {
          set('showButton', checked);
        }}
      />
      <Checkbox
        label={t(locale, 'navSticky')}
        checked={nav.sticky}
        onChange={(checked) => {
          set('sticky', checked);
        }}
      />
    </div>
  );
}

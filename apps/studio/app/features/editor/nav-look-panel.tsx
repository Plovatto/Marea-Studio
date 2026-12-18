import { createTranslator, studio } from '@marea/i18n';
import { LINK_STYLES, MOBILE_MENUS, NAV_LAYOUTS, NAV_STYLES, type Site } from '@marea/schema';
import { ChoiceGrid, Segmented, Switch } from '@marea/ui';
import { PANEL, SizeField } from './nav-fields.tsx';
import { clearSocial, setNav } from './nav-ops.ts';
import { LayoutPreview, StyleBarPreview } from './nav-previews.tsx';
import type { NavPanelProps } from './nav-props.ts';
import { NavSocialFields } from './nav-social-fields.tsx';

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

export function NavLookPanel(
  props: Readonly<NavPanelProps & { socialOpen: boolean; onSocialOpen: (open: boolean) => void }>,
) {
  const { locale, site, change, announce, socialOpen, onSocialOpen } = props;
  const { nav } = site;
  const set = (key: keyof Nav, value: unknown) => {
    change((current) => setNav(current, [key], value));
  };
  return (
    <div className={PANEL}>
      <ChoiceGrid<Nav['layout']>
        look="button"
        showLabel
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
        look="card"
        showLabel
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
      <SizeField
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
        showLabel
        label={t(locale, 'navLinkStyle')}
        value={nav.linkStyle}
        options={LINK_STYLES.map((style) => ({ value: style, label: t(locale, LINK_KEYS[style]) }))}
        onChange={(value) => {
          set('linkStyle', value);
        }}
      />
      <Segmented<Nav['mobile']>
        showLabel
        label={t(locale, 'navMobile')}
        value={nav.mobile}
        options={MOBILE_MENUS.map((mode) => ({ value: mode, label: t(locale, MOBILE_KEYS[mode]) }))}
        onChange={(value) => {
          set('mobile', value);
        }}
      />
      <Switch
        large
        label={t(locale, 'navShowButton')}
        hint={t(locale, 'navShowButtonHint')}
        checked={nav.showButton}
        onChange={(checked) => {
          set('showButton', checked);
        }}
      />
      <Switch
        large
        label={t(locale, 'navSticky')}
        hint={t(locale, 'navStickyHint')}
        checked={nav.sticky}
        onChange={(checked) => {
          set('sticky', checked);
        }}
      />
      <Switch
        large
        label={t(locale, 'navSocialSwitch')}
        hint={t(locale, 'navSocialHint')}
        checked={socialOpen || nav.social.length > 0}
        onChange={(checked) => {
          onSocialOpen(checked);
          if (!checked && change(clearSocial)) announce(t(locale, 'navSocialCleared'));
        }}
      />
      {socialOpen || nav.social.length > 0 ? <NavSocialFields {...props} /> : null}
    </div>
  );
}

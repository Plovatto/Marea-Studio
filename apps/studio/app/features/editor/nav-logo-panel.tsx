import { createTranslator, studio } from '@marea/i18n';
import { LOGO_FONTS, LOGO_ICONS, type Site } from '@marea/schema';
import { ChoiceGrid, Segmented } from '@marea/ui';
import { PANEL, SizeField } from './nav-fields.tsx';
import { setLogoType, setNav, type LogoKind } from './nav-ops.ts';
import { SamplePreview } from './nav-previews.tsx';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

type Logo = Site['nav']['logo'];

const TYPES = [
  { value: 'texto', label: 'navLogoText', sample: 'Aa' },
  { value: 'ponto', label: 'navLogoDot', sample: '● Aa' },
  { value: 'icone', label: 'navLogoIcon', sample: '✦ Aa' },
] as const satisfies readonly { value: LogoKind; label: string; sample: string }[];

const ICONS = {
  onda: { label: 'navIconWave', glyph: '≈' },
  estrela: { label: 'navIconStar', glyph: '✦' },
  folha: { label: 'navIconLeaf', glyph: '❦' },
  raio: { label: 'navIconBolt', glyph: 'ϟ' },
  circulo: { label: 'navIconCircle', glyph: '●' },
  losango: { label: 'navIconDiamond', glyph: '◆' },
} as const satisfies Record<NonNullable<Logo['icon']>, { label: string; glyph: string }>;

const FONT_KEYS = {
  titulos: 'navFontHeadings',
  textos: 'navFontBody',
  mao: 'navFontHand',
} as const satisfies Record<Logo['font'], string>;

export function NavLogoPanel({ locale, site, change }: Readonly<NavPanelProps>) {
  const { logo } = site.nav;
  const set = (key: 'icon' | 'size' | 'font', value: string) => {
    change((current) => setNav(current, ['logo', key], value));
  };
  return (
    <div className={PANEL}>
      <ChoiceGrid<LogoKind | 'imagem'>
        look="button"
        showLabel
        label={t(locale, 'navLogoType')}
        value={logo.type}
        options={TYPES.map(({ value, label, sample }) => ({
          value,
          label: t(locale, label),
          preview: <SamplePreview sample={sample} />,
        }))}
        onChange={(value) => {
          if (value !== 'imagem') change((current) => setLogoType(current, value));
        }}
      />
      {logo.type === 'icone' ? (
        <ChoiceGrid<NonNullable<Logo['icon']>>
          look="icon"
          showLabel
          label={t(locale, 'navLogoIconPick')}
          value={logo.icon ?? 'onda'}
          options={LOGO_ICONS.map((icon) => ({
            value: icon,
            label: t(locale, ICONS[icon].label),
            preview: ICONS[icon].glyph,
          }))}
          onChange={(value) => {
            set('icon', value);
          }}
        />
      ) : null}
      <SizeField
        label={t(locale, 'navLogoSize')}
        value={logo.size}
        labels={{
          p: t(locale, 'navLogoSizeS'),
          m: t(locale, 'navLogoSizeM'),
          g: t(locale, 'navLogoSizeL'),
        }}
        onChange={(value) => {
          set('size', value);
        }}
      />
      <Segmented<Logo['font']>
        showLabel
        label={t(locale, 'navLogoFont')}
        value={logo.font}
        options={LOGO_FONTS.map((font) => ({ value: font, label: t(locale, FONT_KEYS[font]) }))}
        onChange={(value) => {
          set('font', value);
        }}
      />
    </div>
  );
}

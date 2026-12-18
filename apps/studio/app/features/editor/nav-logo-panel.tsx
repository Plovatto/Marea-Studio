import { createTranslator, studio } from '@marea/i18n';
import { LOGO_FONTS, LOGO_ICONS, type Site } from '@marea/schema';
import { ChoiceGrid, Segmented } from '@marea/ui';
import { useState } from 'react';
import { ImageUploadField } from './image-upload-field.tsx';
import { PANEL, SizeField } from './nav-fields.tsx';
import { setLogoImage, setLogoType, setNav } from './nav-ops.ts';
import { SamplePreview } from './nav-previews.tsx';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

type Logo = Site['nav']['logo'];

const TYPES = [
  { value: 'texto', label: 'navLogoText', sample: 'Aa' },
  { value: 'ponto', label: 'navLogoDot', sample: '● Aa' },
  { value: 'icone', label: 'navLogoIcon', sample: '✦ Aa' },
  { value: 'imagem', label: 'navLogoImage', sample: '▣' },
] as const satisfies readonly { value: Logo['type']; label: string; sample: string }[];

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

export function NavLogoPanel({ locale, site, change, announce, upload }: Readonly<NavPanelProps>) {
  const { logo } = site.nav;
  const [picking, setPicking] = useState(false);
  const shown = picking ? 'imagem' : logo.type;
  const set = (key: 'icon' | 'size' | 'font', value: string) => {
    change((current) => setNav(current, ['logo', key], value));
  };
  return (
    <div className={PANEL}>
      <ChoiceGrid<Logo['type']>
        look="button"
        showLabel
        label={t(locale, 'navLogoType')}
        value={shown}
        options={TYPES.map(({ value, label, sample }) => ({
          value,
          label: t(locale, label),
          preview: <SamplePreview sample={sample} />,
        }))}
        onChange={(value) => {
          setPicking(value === 'imagem');
          if (value !== 'imagem') change((current) => setLogoType(current, value));
        }}
      />
      {shown === 'imagem' ? (
        <ImageUploadField
          locale={locale}
          label={t(locale, logo.type === 'imagem' ? 'imageReplace' : 'navLogoUpload')}
          use="logo"
          upload={upload}
          onUploaded={(key) => {
            setPicking(false);
            change((current) => setLogoImage(current, key));
          }}
          announce={announce}
        />
      ) : null}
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

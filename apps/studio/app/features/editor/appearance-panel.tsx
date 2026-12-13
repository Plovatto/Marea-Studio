import { FONT_CHOICES } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { BUTTON_STYLES, RADII, SIZES, type Site } from '@marea/schema';
import { Checkbox, ColorInput, Select } from '@marea/ui';
import type { ReactNode } from 'react';

const t = createTranslator(studio);

type Theme = Site['theme'];

const COLORS = [
  ['pageBg', 'colorPage'],
  ['accent', 'colorAccent'],
  ['accent2', 'colorAccent2'],
] as const;

const FONT_FIELDS = [
  ['fontHeading', 'fontHeading'],
  ['fontBody', 'fontBody'],
] as const;

const STYLE_KEYS = {
  solido: 'buttonSolid',
  contorno: 'buttonOutline',
  pilula: 'buttonPill',
  vidro: 'buttonGlass',
  suave: 'buttonSoft',
  degrade: 'buttonGradient',
  sombra: 'buttonShadow',
  tresd: 'buttonRaised',
  brutal: 'buttonBrutal',
  neon: 'buttonNeon',
  contraste: 'buttonContrast',
  sublinhado: 'buttonUnderline',
} as const satisfies Record<Theme['button'], string>;

const SIZE_KEYS = { p: 'sizeSmall', m: 'sizeMedium', g: 'sizeLarge' } as const;

const CORNER_KEYS = {
  0: 'cornersSquare',
  6: 'cornersSlight',
  14: 'cornersMedium',
  22: 'cornersRound',
  32: 'cornersVeryRound',
} as const;

interface AppearancePanelProps {
  locale: Locale;
  theme: Theme;
  onChange: <Key extends keyof Theme>(key: Key, value: Theme[Key], editing?: string) => void;
  onDone: () => void;
}

function Group({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

const fontOptions = (current: string) =>
  (FONT_CHOICES.includes(current) ? FONT_CHOICES : [current, ...FONT_CHOICES]).map((font) => ({
    value: font,
    label: font,
  }));

export function AppearancePanel({
  locale,
  theme,
  onChange,
  onDone,
}: Readonly<AppearancePanelProps>) {
  return (
    <div className="grid content-start gap-6" onBlur={onDone}>
      <Group title={t(locale, 'groupColors')}>
        {COLORS.map(([key, label]) => (
          <ColorInput
            key={key}
            label={t(locale, label)}
            errorMessage={t(locale, 'errorColor')}
            value={theme[key]}
            onChange={(value) => {
              onChange(key, value, `theme.${key}`);
            }}
          />
        ))}
      </Group>
      <Group title={t(locale, 'groupFonts')}>
        {FONT_FIELDS.map(([key, label]) => (
          <Select
            key={key}
            label={t(locale, label)}
            value={theme[key]}
            options={fontOptions(theme[key])}
            onChange={(value) => {
              onChange(key, value);
            }}
          />
        ))}
      </Group>
      <Group title={t(locale, 'groupButtons')}>
        <Select<Theme['button']>
          label={t(locale, 'buttonStyle')}
          value={theme.button}
          options={BUTTON_STYLES.map((style) => ({
            value: style,
            label: t(locale, STYLE_KEYS[style]),
          }))}
          onChange={(value) => {
            onChange('button', value);
          }}
        />
        <Select<Theme['buttonSize']>
          label={t(locale, 'buttonSize')}
          value={theme.buttonSize}
          options={SIZES.map((size) => ({ value: size, label: t(locale, SIZE_KEYS[size]) }))}
          onChange={(value) => {
            onChange('buttonSize', value);
          }}
        />
        <Checkbox
          label={t(locale, 'buttonUpper')}
          checked={theme.buttonUpper}
          onChange={(value) => {
            onChange('buttonUpper', value);
          }}
        />
        <Checkbox
          label={t(locale, 'buttonArrow')}
          checked={theme.buttonArrow}
          onChange={(value) => {
            onChange('buttonArrow', value);
          }}
        />
        <Select
          label={t(locale, 'corners')}
          value={String(theme.radius)}
          options={RADII.map((radius) => ({
            value: String(radius),
            label: t(locale, CORNER_KEYS[radius]),
          }))}
          onChange={(value) => {
            const radius = RADII.find((entry) => String(entry) === value);
            if (radius !== undefined) onChange('radius', radius);
          }}
        />
      </Group>
    </div>
  );
}

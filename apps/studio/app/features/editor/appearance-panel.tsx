import { StylePreview } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { BUTTON_STYLES, CARD_STYLES, RADII, SIZES, type Site } from '@marea/schema';
import { Checkbox, ChoiceGrid, ColorInput, Select } from '@marea/ui';
import type { ReactNode } from 'react';
import { FontFields } from './font-fields.tsx';
import { matchingReadyStyle, READY_STYLES, type ReadyStyleId } from './ready-styles.ts';

const t = createTranslator(studio);

type Theme = Site['theme'];

const READY_STYLE_KEYS = {
  marea: 'styleMarea',
  elegantNight: 'styleElegantNight',
  paperInk: 'stylePaperInk',
  tech: 'styleTech',
  sweet: 'styleSweet',
  minimal: 'styleMinimal',
  nature: 'styleNature',
  impact: 'styleImpact',
  luxury: 'styleLuxury',
} as const satisfies Record<ReadyStyleId, string>;

const COLORS = [
  ['pageBg', 'colorPage'],
  ['accent', 'colorAccent'],
  ['accent2', 'colorAccent2'],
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

const CARD_KEYS = {
  borda: 'cardBorder',
  sombra: 'cardShadow',
  vidro: 'cardGlass',
  preenchido: 'cardFilled',
  limpo: 'cardClean',
  neon: 'cardNeon',
  brutal: 'cardBrutal',
  degrade: 'cardGradient',
  papel: 'cardPaper',
  elevado: 'cardRaised',
} as const satisfies Record<Theme['card'], string>;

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
  i18n: Site['i18n'];
  onChange: <Key extends keyof Theme>(key: Key, value: Theme[Key], editing?: string) => void;
  onReadyStyle: (id: ReadyStyleId) => void;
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

export function AppearancePanel({
  locale,
  theme,
  i18n,
  onChange,
  onReadyStyle,
  onDone,
}: Readonly<AppearancePanelProps>) {
  return (
    <div className="grid content-start gap-6" onBlur={onDone}>
      <ChoiceGrid<ReadyStyleId | ''>
        label={t(locale, 'readyStyles')}
        value={matchingReadyStyle(theme) ?? ''}
        options={READY_STYLES.map((entry) => ({
          value: entry.id,
          label: t(locale, READY_STYLE_KEYS[entry.id]),
          preview: (
            <StylePreview part="page" theme={{ ...theme, ...entry.theme, buttonSize: 'p' }} />
          ),
        }))}
        onChange={(value) => {
          if (value) onReadyStyle(value);
        }}
      />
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
        <FontFields
          locale={locale}
          theme={theme}
          i18n={i18n}
          onChange={(key, font) => {
            onChange(key, font);
          }}
        />
      </Group>
      <Group title={t(locale, 'groupButtons')}>
        <ChoiceGrid<Theme['button']>
          label={t(locale, 'buttonStyle')}
          value={theme.button}
          options={BUTTON_STYLES.map((style) => ({
            value: style,
            label: t(locale, STYLE_KEYS[style]),
            preview: (
              <StylePreview part="button" theme={{ ...theme, button: style, buttonSize: 'p' }} />
            ),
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
        <ChoiceGrid
          label={t(locale, 'corners')}
          value={String(theme.radius)}
          options={RADII.map((radius) => ({
            value: String(radius),
            label: t(locale, CORNER_KEYS[radius]),
            preview: (
              <StylePreview
                part="button"
                theme={{ ...theme, button: 'solido', buttonSize: 'g', radius }}
              />
            ),
          }))}
          onChange={(value) => {
            const radius = RADII.find((entry) => String(entry) === value);
            if (radius !== undefined) onChange('radius', radius);
          }}
        />
      </Group>
      <ChoiceGrid<Theme['card']>
        label={t(locale, 'cardStyle')}
        value={theme.card}
        options={CARD_STYLES.map((style) => ({
          value: style,
          label: t(locale, CARD_KEYS[style]),
          preview: <StylePreview part="card" theme={{ ...theme, card: style }} />,
        }))}
        onChange={(value) => {
          onChange('card', value);
        }}
      />
    </div>
  );
}

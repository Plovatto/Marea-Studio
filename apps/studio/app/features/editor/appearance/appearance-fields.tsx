import { StylePreview } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  BUTTON_STYLES,
  CARD_STYLES,
  HEADING_WEIGHTS,
  RADII,
  SIZES,
  TITLE_CASES,
  TITLE_SIZES,
  type Site,
} from '@marea/schema';
import { ChoiceGrid, Segmented, Switch } from '@marea/ui';
import { ColorSwatches, OtherColorTile } from '../shared/index.ts';
import { RHYTHMS, rhythmOf, type Rhythm } from './animation.ts';
import {
  CARD_KEYS,
  CASE_KEYS,
  CORNER_KEYS,
  RHYTHM_KEYS,
  SIZE_KEYS,
  STYLE_KEYS,
  TITLE_SIZE_KEYS,
  WEIGHT_KEYS,
} from './appearance-keys.ts';
import { ACCENTS, PAGE_BACKGROUNDS, SUPPORT_COLORS } from './palettes.ts';
import { StyleCatalog, type OwnCatalog } from './style-catalog.tsx';

const t = createTranslator(studio);

type Theme = Site['theme'];

const CORNER_ROUNDING = 2.2;

export type ThemeChange = <Key extends keyof Theme>(
  key: Key,
  value: Theme[Key],
  editing?: string,
) => void;

interface ThemeFieldsProps {
  locale: Locale;
  theme: Theme;
  onChange: ThemeChange;
}

interface ColorFieldsProps extends ThemeFieldsProps {
  previewText: { title: string; body: string; action: string };
  onDone: () => void;
}

export function ColorFields({
  locale,
  theme,
  previewText,
  onChange,
  onDone,
}: Readonly<ColorFieldsProps>) {
  return (
    <>
      <StylePreview part="colors" theme={theme} text={previewText} />
      <ChoiceGrid<string>
        label={t(locale, 'colorPage')}
        look="swatch"
        showLabel
        value={
          PAGE_BACKGROUNDS.find(([hex]) => hex.toLowerCase() === theme.pageBg.toLowerCase())?.[0] ??
          ''
        }
        options={PAGE_BACKGROUNDS.map(([hex, key]) => ({
          value: hex,
          label: t(locale, key),
          preview: (
            <span
              className="block size-[26px] rounded-full shadow-[inset_0_0_0_1px_rgba(127,127,127,0.4)]"
              style={{ background: hex }}
            />
          ),
        }))}
        extra={
          <OtherColorTile
            text={t(locale, 'colorOther')}
            label={t(locale, 'colorOtherBackground')}
            value={theme.pageBg}
            onPick={(value) => {
              onChange('pageBg', value, 'theme.pageBg');
            }}
            onCommit={onDone}
          />
        }
        onChange={(value) => {
          onChange('pageBg', value);
        }}
      />
      <ColorSwatches
        label={t(locale, 'colorBrand')}
        value={theme.accent}
        options={ACCENTS.map(([value, key]) => ({ value, label: t(locale, key) }))}
        pick={{ title: t(locale, 'colorOtherTitle'), label: t(locale, 'colorChooseOther') }}
        onChange={(value) => {
          onChange('accent', value);
        }}
        onFree={(value) => {
          onChange('accent', value, 'theme.accent');
        }}
        onFreeDone={onDone}
      />
      <ColorSwatches
        label={t(locale, 'colorSupport')}
        note={t(locale, 'colorSupportNote')}
        value={theme.accent2}
        options={SUPPORT_COLORS.map((value) => ({ value, label: value }))}
        pick={{ title: t(locale, 'colorOtherTitle'), label: t(locale, 'colorChooseSupport') }}
        onChange={(value) => {
          onChange('accent2', value);
        }}
        onFree={(value) => {
          onChange('accent2', value, 'theme.accent2');
        }}
        onFreeDone={onDone}
      />
    </>
  );
}

export function TitleFields({ locale, theme, onChange }: Readonly<ThemeFieldsProps>) {
  return (
    <>
      <Segmented<Theme['titleSize']>
        showLabel
        label={t(locale, 'titleSize')}
        value={theme.titleSize}
        options={TITLE_SIZES.map((size) => ({
          value: size,
          label: t(locale, TITLE_SIZE_KEYS[size]),
        }))}
        onChange={(value) => {
          onChange('titleSize', value);
        }}
      />
      <Segmented
        showLabel
        label={t(locale, 'titleWeight')}
        value={String(theme.headingWeight)}
        options={HEADING_WEIGHTS.map((weight) => ({
          value: String(weight),
          label: t(locale, WEIGHT_KEYS[weight]),
        }))}
        onChange={(value) => {
          const weight = HEADING_WEIGHTS.find((entry) => String(entry) === value);
          if (weight !== undefined) onChange('headingWeight', weight);
        }}
      />
      <Segmented<Theme['titleCase']>
        showLabel
        label={t(locale, 'titleCase')}
        value={theme.titleCase}
        options={TITLE_CASES.map((mode) => ({ value: mode, label: t(locale, CASE_KEYS[mode]) }))}
        onChange={(value) => {
          onChange('titleCase', value);
        }}
      />
    </>
  );
}

interface StyleFieldsProps extends ThemeFieldsProps {
  customStyles: Site['customStyles'];
  catalog: OwnCatalog;
}

export function ButtonFields({
  locale,
  theme,
  customStyles,
  catalog,
  onChange,
}: Readonly<StyleFieldsProps>) {
  return (
    <>
      <StyleCatalog<Theme['button']>
        locale={locale}
        kind="buttons"
        styles={customStyles.buttons}
        chosen={theme.customButton}
        catalog={catalog}
        label={t(locale, 'buttonStyle')}
        look="button"
        preview={(own) => (
          <StylePreview
            part="button"
            theme={{ ...theme, customButton: own }}
            own={customStyles}
            text={{ action: t(locale, 'previewBuy') }}
          />
        )}
        onPickOwn={(id) => {
          onChange('customButton', id);
        }}
        builtIn={{
          value: theme.button,
          options: BUTTON_STYLES.map((style) => ({
            value: style,
            label: t(locale, STYLE_KEYS[style]),
            preview: (
              <StylePreview
                part="button"
                theme={{ ...theme, button: style }}
                text={{ action: t(locale, 'previewBuy') }}
              />
            ),
          })),
          onChange: (value) => {
            onChange('button', value);
          },
        }}
      />
      <Segmented<Theme['buttonSize']>
        showLabel
        label={t(locale, 'buttonSize')}
        value={theme.buttonSize}
        options={SIZES.map((size) => ({ value: size, label: t(locale, SIZE_KEYS[size]) }))}
        onChange={(value) => {
          onChange('buttonSize', value);
        }}
      />
      <Segmented
        showLabel
        label={t(locale, 'buttonText')}
        value={theme.buttonUpper ? 'upper' : 'normal'}
        options={TITLE_CASES.map((mode) => ({ value: mode, label: t(locale, CASE_KEYS[mode]) }))}
        onChange={(value) => {
          onChange('buttonUpper', value === 'upper');
        }}
      />
      <Switch
        label={t(locale, 'buttonArrow')}
        decoration=" →"
        checked={theme.buttonArrow}
        onChange={(value) => {
          onChange('buttonArrow', value);
        }}
      />
    </>
  );
}

export function CardFields({
  locale,
  theme,
  customStyles,
  catalog,
  onChange,
}: Readonly<StyleFieldsProps>) {
  return (
    <>
      <p className="text-xs leading-[1.45] text-muted">{t(locale, 'cardsHint')}</p>
      <StyleCatalog<Theme['card']>
        locale={locale}
        kind="cards"
        styles={customStyles.cards}
        chosen={theme.customCard}
        catalog={catalog}
        label={t(locale, 'cardStyle')}
        look="card"
        preview={(own) => (
          <StylePreview part="card" theme={{ ...theme, customCard: own }} own={customStyles} />
        )}
        onPickOwn={(id) => {
          onChange('customCard', id);
        }}
        builtIn={{
          value: theme.card,
          options: CARD_STYLES.map((style) => ({
            value: style,
            label: t(locale, CARD_KEYS[style]),
            preview: <StylePreview part="card" theme={{ ...theme, card: style }} />,
          })),
          onChange: (value) => {
            onChange('card', value);
          },
        }}
      />
    </>
  );
}

export function CornerFields({ locale, theme, onChange }: Readonly<ThemeFieldsProps>) {
  return (
    <>
      <ChoiceGrid<string>
        label={t(locale, 'cornersLabel')}
        look="shape"
        showLabel
        value={String(theme.radius)}
        options={RADII.map((radius) => ({
          value: String(radius),
          label: t(locale, CORNER_KEYS[radius]),
          preview: (
            <span
              className="block size-[26px] border-2 border-current"
              style={{ borderRadius: Math.round(radius / CORNER_ROUNDING) }}
            />
          ),
        }))}
        onChange={(value) => {
          const radius = RADII.find((entry) => String(entry) === value);
          if (radius !== undefined) onChange('radius', radius);
        }}
      />
      <Segmented<Rhythm>
        showLabel
        label={t(locale, 'rhythmLabel')}
        value={rhythmOf(theme.energy)}
        options={RHYTHMS.map((rhythm) => ({
          value: rhythm.id,
          label: t(locale, RHYTHM_KEYS[rhythm.id]),
        }))}
        onChange={(value) => {
          const rhythm = RHYTHMS.find((entry) => entry.id === value);
          if (rhythm) onChange('energy', rhythm.energy);
        }}
      />
    </>
  );
}

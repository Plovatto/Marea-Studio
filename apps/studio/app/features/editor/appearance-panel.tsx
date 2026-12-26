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
  chosenStyle,
  type CustomLookKind,
  type Site,
} from '@marea/schema';
import { ChoiceGrid, Segmented, Switch } from '@marea/ui';
import { useId } from 'react';
import { AccordionGroup } from './accordion-group.tsx';
import { RHYTHMS, rhythmOf, type Rhythm } from './animation.ts';
import { ColorSwatches, OtherColorTile } from './color-swatches.tsx';
import { tStyle } from './element-style-controls.tsx';
import { FontFields } from './font-fields.tsx';
import type { AppearanceGroup, OpenGroups } from './layout-prefs.ts';
import { ACCENTS, PAGE_BACKGROUNDS, SUPPORT_COLORS } from './palettes.ts';
import { matchingReadyStyle, READY_STYLES, type ReadyStyleId } from './ready-styles.ts';
import { StyleCatalog, type OwnCatalog } from './style-catalog.tsx';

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

const TITLE_SIZE_KEYS = {
  p: 'titleSizeP',
  m: 'titleSizeM',
  g: 'titleSizeG',
  gg: 'titleSizeGG',
} as const satisfies Record<Theme['titleSize'], string>;

const WEIGHT_KEYS = {
  300: 'weightThin',
  400: 'weightNormal',
  600: 'weightStrong',
  800: 'weightExtra',
} as const satisfies Record<Theme['headingWeight'], string>;

const CASE_KEYS = {
  normal: 'caseNormal',
  upper: 'caseUpper',
} as const satisfies Record<Theme['titleCase'], string>;

const CORNER_KEYS = {
  0: 'cornersSquare',
  6: 'cornersSlight',
  14: 'cornersMedium',
  22: 'cornersRound',
  32: 'cornersVeryRound',
} as const;

const CORNER_ROUNDING = 2.2;

const RHYTHM_KEYS = {
  calm: 'rhythmCalm',
  normal: 'rhythmNormal',
  lively: 'rhythmLively',
} as const satisfies Record<Rhythm, string>;

interface AppearancePanelProps {
  locale: Locale;
  theme: Theme;
  customStyles: Site['customStyles'];
  catalog: OwnCatalog;
  i18n: Site['i18n'];
  groups: OpenGroups;
  onToggleGroup: (group: AppearanceGroup) => void;
  onChange: <Key extends keyof Theme>(key: Key, value: Theme[Key], editing?: string) => void;
  onReadyStyle: (id: ReadyStyleId) => void;
  onStyle: (() => void) | undefined;
  onFonts: (
    heading: Theme['fontHeading'],
    body: Theme['fontBody'],
    weight: Theme['headingWeight'],
  ) => void;
  onDone: () => void;
}

export function AppearancePanel({
  locale,
  theme,
  customStyles,
  catalog,
  i18n,
  groups,
  onToggleGroup,
  onChange,
  onReadyStyle,
  onStyle,
  onFonts,
  onDone,
}: Readonly<AppearancePanelProps>) {
  const group = (id: AppearanceGroup, title: string, hint?: string) => ({
    title,
    hint,
    open: groups[id],
    onToggle: () => {
      onToggleGroup(id);
    },
  });
  const previewText = {
    title: t(locale, 'previewTitle'),
    body: t(locale, 'previewBody'),
    action: t(locale, 'previewAction'),
  };

  const styleHintId = useId();
  const styled = { theme, customStyles };
  const ownName = (kind: CustomLookKind) => chosenStyle(styled, kind)?.name;

  return (
    <div className="flex flex-col gap-2.5" onBlur={onDone}>
      <AccordionGroup {...group('kits', t(locale, 'readyStyles'), t(locale, 'readyStylesHint'))}>
        <ChoiceGrid<ReadyStyleId | ''>
          label={t(locale, 'readyStyles')}
          look="kit"
          value={matchingReadyStyle(theme) ?? ''}
          options={READY_STYLES.map((entry) => ({
            value: entry.id,
            label: t(locale, READY_STYLE_KEYS[entry.id]),
            preview: <StylePreview part="page" theme={{ ...theme, ...entry.theme }} />,
          }))}
          onChange={(value) => {
            if (value) onReadyStyle(value);
          }}
        />
      </AccordionGroup>
      <AccordionGroup {...group('colors', t(locale, 'groupColors'))}>
        <StylePreview part="colors" theme={theme} text={previewText} />
        <ChoiceGrid<string>
          label={t(locale, 'colorPage')}
          look="swatch"
          showLabel
          value={
            PAGE_BACKGROUNDS.find(
              ([hex]) => hex.toLowerCase() === theme.pageBg.toLowerCase(),
            )?.[0] ?? ''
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
      </AccordionGroup>
      <AccordionGroup
        {...group('fonts', t(locale, 'groupFonts'), `${theme.fontHeading} + ${theme.fontBody}`)}
      >
        <FontFields
          locale={locale}
          theme={theme}
          i18n={i18n}
          onChange={(key, font) => {
            onChange(key, font);
          }}
          onPair={onFonts}
        />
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
      </AccordionGroup>
      <AccordionGroup
        {...group(
          'buttons',
          t(locale, 'groupButtons'),
          ownName('buttons') ?? t(locale, STYLE_KEYS[theme.button]),
        )}
      >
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
      </AccordionGroup>
      <AccordionGroup
        {...group(
          'cards',
          t(locale, 'groupCards'),
          ownName('cards') ?? t(locale, CARD_KEYS[theme.card]),
        )}
      >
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
      </AccordionGroup>
      <AccordionGroup {...group('corners', t(locale, 'corners'))}>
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
      </AccordionGroup>
      <section className="grid gap-2 rounded-[14px] border border-line bg-surface p-3.5">
        <p id={styleHintId} className="text-xs leading-[1.45] text-muted">
          {tStyle(locale, onStyle ? 'shortcutHint' : 'shortcutNone')}
        </p>
        <button
          type="button"
          aria-disabled={onStyle ? undefined : true}
          aria-describedby={styleHintId}
          className="min-h-11 rounded-[11px] border border-line bg-panel px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-ink aria-disabled:opacity-50"
          onClick={() => {
            onStyle?.();
          }}
        >
          {tStyle(locale, 'shortcut')}
        </button>
      </section>
    </div>
  );
}

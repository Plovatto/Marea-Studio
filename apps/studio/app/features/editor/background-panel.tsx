import { BackgroundPreview } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { BACKGROUND_PATTERNS, GRADIENT_ANGLES, type Site } from '@marea/schema';
import { ChoiceGrid, Segmented } from '@marea/ui';
import type { Section } from '../../lib/sections.ts';
import {
  BACKGROUND_TYPES,
  backgroundOf,
  setBackground,
  swatches,
  type Background,
  type BackgroundType,
} from './background.ts';
import { ColorBox, ColorSwatches } from './color-swatches.tsx';
import { PANEL } from './nav-fields.tsx';

const t = createTranslator(studio);

const TYPE_KEYS = {
  tema: 'bgTheme',
  cor: 'bgColor',
  degrade: 'bgGradient',
  efeito: 'bgEffect',
} as const satisfies Record<BackgroundType, string>;

const ANGLE_KEYS = {
  135: 'bgAngleDiagonal',
  180: 'bgAngleDown',
  90: 'bgAngleSide',
  radial: 'bgAngleRadial',
} as const satisfies Record<(typeof GRADIENT_ANGLES)[number], string>;

const ENDS = [
  { key: 'from', text: 'bgFrom', label: 'bgFromLabel' },
  { key: 'to', text: 'bgTo', label: 'bgToLabel' },
] as const;

const PATTERN_KEYS = {
  pontos: 'bgDots',
  grade: 'bgGrid',
  listras: 'bgStripes',
  granulado: 'bgGrain',
  holofote: 'bgSpot',
} as const satisfies Record<(typeof BACKGROUND_PATTERNS)[number], string>;

interface BackgroundPanelProps {
  locale: Locale;
  theme: Site['theme'];
  section: Section;
  change: (operation: (site: Site) => Site, editing?: string) => void;
  onDone: () => void;
  announce: (message: string) => void;
}

const LEGEND = 'mb-2.5 text-xs font-semibold text-text-2';

export function BackgroundPanel({
  locale,
  theme,
  section,
  change,
  onDone,
  announce,
}: Readonly<BackgroundPanelProps>) {
  const { background } = section;
  const set = (next: Background, editing?: string) => {
    change(
      (current) => setBackground(current, section.id, next),
      editing ? `${section.id}.background.${editing}` : undefined,
    );
  };
  const plain = () => {
    set(backgroundOf('tema', theme));
    announce(t(locale, 'bgBackToPlain', { plain: t(locale, TYPE_KEYS.tema) }));
  };

  return (
    <div className={PANEL} onBlur={onDone}>
      <ChoiceGrid<BackgroundType>
        look="fill"
        showLabel
        label={t(locale, 'bgType')}
        value={background.type}
        options={BACKGROUND_TYPES.map((type) => ({
          value: type,
          label: t(locale, TYPE_KEYS[type]),
          suffix:
            type === background.type && type !== 'tema' ? (
              <>
                <span aria-hidden="true">{'  ×'}</span>
                <span className="sr-only">
                  {', '}
                  {t(locale, 'bgPickedHint', { plain: t(locale, TYPE_KEYS.tema) })}
                </span>
              </>
            ) : undefined,
          preview: (
            <BackgroundPreview
              background={type === background.type ? background : backgroundOf(type, theme)}
              theme={theme}
            />
          ),
        }))}
        onChange={(type) => {
          set(backgroundOf(type, theme));
        }}
        onReselect={plain}
      />
      {background.type === 'cor' ? (
        <ColorSwatches
          label={t(locale, 'bgColor')}
          value={background.color}
          options={swatches(theme.accent).map((value) => ({ value, label: value }))}
          pick={{ title: t(locale, 'colorOtherTitle'), label: t(locale, 'colorOtherTitle') }}
          onChange={(color) => {
            set({ type: 'cor', color });
          }}
          onFree={(color) => {
            set({ type: 'cor', color }, 'color');
          }}
          onFreeDone={onDone}
        />
      ) : null}
      {background.type === 'degrade' ? (
        <>
          <fieldset>
            <legend className={LEGEND}>{t(locale, 'bgGradientColors')}</legend>
            <div className="flex items-center gap-3">
              {ENDS.map(({ key, text, label }) => (
                <label key={key} className="flex items-center gap-2 text-[12.5px]">
                  {t(locale, text)}
                  <ColorBox
                    label={t(locale, label)}
                    value={background[key]}
                    onPick={(color) => {
                      set({ ...background, [key]: color }, key);
                    }}
                    onCommit={onDone}
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <Segmented
            showLabel
            label={t(locale, 'bgDirection')}
            value={String(background.angle)}
            options={GRADIENT_ANGLES.map((angle) => ({
              value: String(angle),
              label: t(locale, ANGLE_KEYS[angle]),
            }))}
            onChange={(value) => {
              const angle = GRADIENT_ANGLES.find((entry) => String(entry) === value);
              if (angle !== undefined) set({ ...background, angle });
            }}
          />
        </>
      ) : null}
      {background.type === 'efeito' ? (
        <ChoiceGrid<(typeof BACKGROUND_PATTERNS)[number]>
          look="fill"
          showLabel
          label={t(locale, 'bgPattern')}
          value={background.pattern}
          options={BACKGROUND_PATTERNS.map((pattern) => ({
            value: pattern,
            label: t(locale, PATTERN_KEYS[pattern]),
            preview: (
              <BackgroundPreview
                background={{ type: 'efeito', pattern }}
                theme={theme}
                framed={false}
              />
            ),
          }))}
          onChange={(pattern) => {
            set({ type: 'efeito', pattern });
          }}
        />
      ) : null}
    </div>
  );
}

import { BackgroundPreview } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  BACKGROUND_PATTERNS,
  GRADIENT_ANGLES,
  IMAGE_EFFECTS,
  IMAGE_OVERLAYS,
  type Site,
} from '@marea/schema';
import { ChoiceGrid, Segmented } from '@marea/ui';
import { ColorBox } from '../shared/index.ts';
import type { Background } from './background.ts';

const t = createTranslator(studio);

type Theme = Site['theme'];
type Overlay = (typeof IMAGE_OVERLAYS)[number];
type BackgroundOf<Type extends Background['type']> = Extract<Background, { type: Type }>;
type SetBackground = (next: Background, editing?: string) => void;

const EFFECT_KEYS = {
  parada: 'bgImageStill',
  zoom: 'bgImageZoom',
  paralaxe: 'bgImageFixed',
} as const satisfies Record<(typeof IMAGE_EFFECTS)[number], string>;

const OVERLAY_KEYS = {
  0: 'bgOverlayNone',
  25: 'bgOverlayLow',
  45: 'bgOverlayMid',
  65: 'bgOverlayHigh',
} as const satisfies Record<Overlay, string>;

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

const LEGEND = 'mb-2.5 text-xs font-semibold text-text-2';

interface OverlayFieldProps {
  locale: Locale;
  value: Overlay;
  hint: string | undefined;
  onChange: (overlay: Overlay) => void;
}

export function OverlayField({ locale, value, hint, onChange }: Readonly<OverlayFieldProps>) {
  return (
    <div className="grid gap-1.5">
      <Segmented
        showLabel
        label={t(locale, 'bgOverlay')}
        value={String(value)}
        options={IMAGE_OVERLAYS.map((overlay) => ({
          value: String(overlay),
          label: t(locale, OVERLAY_KEYS[overlay]),
        }))}
        onChange={(picked) => {
          const overlay = IMAGE_OVERLAYS.find((entry) => String(entry) === picked);
          if (overlay !== undefined) onChange(overlay);
        }}
      />
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

interface ImageFieldsProps {
  locale: Locale;
  background: BackgroundOf<'imagem'>;
  set: SetBackground;
}

export function ImageFields({ locale, background, set }: Readonly<ImageFieldsProps>) {
  return (
    <>
      <Segmented<(typeof IMAGE_EFFECTS)[number]>
        showLabel
        label={t(locale, 'bgImageEffect')}
        value={background.effect}
        options={IMAGE_EFFECTS.map((effect) => ({
          value: effect,
          label: t(locale, EFFECT_KEYS[effect]),
        }))}
        onChange={(effect) => {
          set({ ...background, effect });
        }}
      />
      <OverlayField
        locale={locale}
        value={background.overlay}
        hint={t(locale, 'bgOverlayHint')}
        onChange={(overlay) => {
          set({ ...background, overlay });
        }}
      />
    </>
  );
}

interface GradientFieldsProps {
  locale: Locale;
  background: BackgroundOf<'degrade'>;
  set: SetBackground;
  onDone: () => void;
}

export function GradientFields({ locale, background, set, onDone }: Readonly<GradientFieldsProps>) {
  return (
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
  );
}

interface PatternFieldProps {
  locale: Locale;
  theme: Theme;
  background: BackgroundOf<'efeito'>;
  set: SetBackground;
}

export function PatternField({ locale, theme, background, set }: Readonly<PatternFieldProps>) {
  return (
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
  );
}

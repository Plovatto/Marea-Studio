import { BackgroundPreview, mareOverlay } from '@marea/blocks';
import { assistant, createTranslator, studio, type Locale } from '@marea/i18n';
import {
  BACKGROUND_PATTERNS,
  GRADIENT_ANGLES,
  IMAGE_EFFECTS,
  IMAGE_OVERLAYS,
  LIMITS,
  type Site,
} from '@marea/schema';
import { ChoiceGrid, Segmented } from '@marea/ui';
import { useState } from 'react';
import type { Section } from '../../lib/sections.ts';
import {
  BACKGROUND_TYPES,
  backgroundOf,
  editMare,
  presetInUse,
  setBackground,
  setPhoto,
  swatches,
  type Background,
  type BackgroundType,
  type MareEdit,
} from './background.ts';
import { ColorBox, ColorSwatches } from './color-swatches.tsx';
import { ImageUploadField } from './image-upload-field.tsx';
import type { UploadImage } from './image-upload.ts';
import { MareFields } from './mare-fields.tsx';
import { PANEL } from './nav-fields.tsx';
import { StyleCatalog, type OwnCatalog } from './style-catalog.tsx';

const t = createTranslator(studio);
const tAssistant = createTranslator(assistant);

export const TYPE_KEYS = {
  tema: 'bgTheme',
  cor: 'bgColor',
  degrade: 'bgGradient',
  imagem: 'bgImage',
  efeito: 'bgEffect',
  mare: 'bgMare',
} as const satisfies Record<BackgroundType, string>;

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
} as const satisfies Record<(typeof IMAGE_OVERLAYS)[number], string>;

const NO_IMAGE = {
  height: 34,
  borderRadius: 7,
  border: '1px solid rgba(0,0,0,.06)',
  background:
    'repeating-linear-gradient(135deg,var(--color-line-strong) 0 5px,var(--color-dot) 5px 10px)',
};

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
  change: (operation: (site: Site) => Site, editing?: string) => boolean;
  mareFull: boolean;
  own: Site['customStyles']['backgrounds'];
  catalog: OwnCatalog;
  onDone: () => void;
  flash: (message: string) => void;
  announce: (message: string) => void;
  upload: UploadImage;
}

const LEGEND = 'mb-2.5 text-xs font-semibold text-text-2';

type Overlay = (typeof IMAGE_OVERLAYS)[number];

interface OverlayFieldProps {
  locale: Locale;
  value: Overlay;
  hint: string | undefined;
  onChange: (overlay: Overlay) => void;
}

function OverlayField({ locale, value, hint, onChange }: Readonly<OverlayFieldProps>) {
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

export function BackgroundPanel({
  locale,
  theme,
  section,
  change,
  mareFull,
  own,
  catalog,
  onDone,
  flash,
  announce,
  upload,
}: Readonly<BackgroundPanelProps>) {
  const { background } = section;
  const [picking, setPicking] = useState(false);
  const shown = picking ? 'imagem' : background.type;
  const previewOf = (type: BackgroundType) => {
    if (type === background.type)
      return <BackgroundPreview background={background} theme={theme} />;
    if (type === 'imagem') return <span className="block" style={NO_IMAGE} />;
    return <BackgroundPreview background={backgroundOf(type, theme)} theme={theme} />;
  };
  const editingKey = (field?: string) => (field ? `${section.id}.background.${field}` : undefined);
  const set = (next: Background, editing?: string) => {
    change((current) => setBackground(current, section.id, next), editingKey(editing));
  };
  const editBackground: MareEdit = (update, editing) =>
    change((current) => editMare(current, section.id, update), editingKey(editing));
  const mareLocked = mareFull && background.type !== 'mare';
  const mareLimit = t(locale, 'bgMareLimit', { max: LIMITS.mareSections });
  const presetOf = (id: string) => own.find((preset) => preset.id === id)?.background;
  const suffixOf = (type: BackgroundType) => {
    if (type === shown && type !== 'tema') {
      return (
        <>
          <span aria-hidden="true">{'  ×'}</span>
          <span className="sr-only">
            {', '}
            {t(locale, 'bgPickedHint', { plain: t(locale, TYPE_KEYS.tema) })}
          </span>
        </>
      );
    }
    if (type !== 'mare' || !mareLocked) return undefined;
    return (
      <span className="sr-only">
        {', '}
        {mareLimit}
      </span>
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
        value={shown}
        options={BACKGROUND_TYPES.map((type) => ({
          value: type,
          label: t(locale, TYPE_KEYS[type]),
          disabled: type === 'mare' && mareLocked,
          suffix: suffixOf(type),
          preview: previewOf(type),
        }))}
        onChange={(type) => {
          setPicking(type === 'imagem');
          if (type !== 'imagem') set(backgroundOf(type, theme));
        }}
        onReselect={() => {
          if (picking) setPicking(false);
          else plain();
        }}
      />
      {mareLocked ? <p className="text-xs text-muted">{mareLimit}</p> : null}
      {shown === 'imagem' ? (
        <ImageUploadField
          locale={locale}
          label={t(locale, background.type === 'imagem' ? 'imageReplace' : 'imageUpload')}
          use="background"
          upload={upload}
          onUploaded={(key) => {
            setPicking(false);
            change((current) => setPhoto(current, section.id, key));
          }}
          announce={announce}
        />
      ) : null}
      {background.type === 'imagem' ? (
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
      ) : null}
      {background.type === 'mare' ? (
        <>
          <MareFields
            locale={locale}
            theme={theme}
            mare={background}
            edit={editBackground}
            onDone={onDone}
            flash={flash}
            announce={announce}
          />
          <OverlayField
            locale={locale}
            value={background.overlay}
            hint={
              mareOverlay(background, theme.accent) > background.overlay
                ? t(locale, 'bgOverlayRaised')
                : undefined
            }
            onChange={(overlay) => {
              editBackground((mare) => ({ ...mare, overlay }));
            }}
          />
        </>
      ) : null}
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
      <StyleCatalog
        locale={locale}
        kind="backgrounds"
        styles={own}
        chosen={presetInUse(own, background)}
        catalog={catalog}
        label={tAssistant(locale, 'ownBackgrounds')}
        showLabel
        look="fill"
        target={section.id}
        locked={(id) => (mareLocked && presetOf(id)?.type === 'mare' ? mareLimit : undefined)}
        preview={(id) => {
          const preset = presetOf(id);
          return preset ? <BackgroundPreview background={preset} theme={theme} /> : null;
        }}
        onPickOwn={(id) => {
          const preset = presetOf(id);
          if (!preset) return;
          setPicking(false);
          set(preset);
        }}
      />
    </div>
  );
}

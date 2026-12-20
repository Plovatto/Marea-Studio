import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  FREE_IMAGE_CORNERS,
  FREE_IMAGE_FRAMES,
  FREE_OPACITIES,
  FREE_SHAPES,
  FREE_TEXT_SIZES,
  FREE_TEXT_WEIGHTS,
  freeForm,
  LIMITS,
  LOGO_FONTS,
  SIZES,
  type Site,
} from '@marea/schema';
import { Chips, Segmented, Slider, Switch } from '@marea/ui';
import { useState } from 'react';
import { numberFormat } from '../../lib/number-format.ts';
import { ColorSwatches } from './color-swatches.tsx';
import type { Free, FreeOf } from './free-ops.ts';
import { ImageUploadField } from './image-upload-field.tsx';
import type { UploadImage } from './image-upload.ts';
import { Hint } from './nav-fields.tsx';
import { clamp } from './part-move.ts';
import { NumberField } from './position-box.tsx';
import { textError, TextInput } from './text-input.tsx';

const t = createTranslator(studio);

type Patch = Readonly<Record<string, unknown>>;

export interface FreeFieldsProps {
  locale: Locale;
  site: Site;
  element: Free;
  set: (patch: Patch) => void;
  type: (patch: Patch, field: string) => void;
  onDone: () => void;
  upload: UploadImage;
  announce: (message: string) => void;
}

const CORNER_KEYS = {
  reto: 'freeCornersStraight',
  suave: 'freeCornersSoft',
  redondo: 'freeCornersRound',
  circulo: 'freeCornersCircle',
} as const;

const FRAME_KEYS = {
  nenhuma: 'freeFrameNone',
  sombra: 'freeFrameShadow',
  polaroid: 'freeFramePolaroid',
  borda: 'freeFrameBorder',
} as const;

const TEXT_SIZE_KEYS = {
  p: 'titleSizeP',
  m: 'titleSizeM',
  g: 'titleSizeG',
  gg: 'titleSizeGG',
} as const;

const BUTTON_SIZE_KEYS = { p: 'titleSizeP', m: 'titleSizeM', g: 'titleSizeG' } as const;

const FONT_KEYS = {
  titulos: 'freeFontHeadings',
  textos: 'freeFontTexts',
  mao: 'navFontHand',
} as const;

const WEIGHT_KEYS = { normal: 'freeWeightNormal', forte: 'weightStrong' } as const;

const SHAPE_KEYS = {
  circulo: 'freeShapeCircle',
  quadrado: 'freeShapeSquare',
  bolha: 'freeShapeBlob',
  anel: 'freeShapeRing',
  estrela: 'freeShapeStar',
} as const;

const OPACITY_KEYS = {
  100: 'freeFadeNone',
  75: 'freeFadeLittle',
  50: 'freeFadeHalf',
  25: 'freeFadeMuch',
} as const;

const SWITCHES = {
  selo: { label: 'freeMotion', on: 'freeSpinning', off: 'freeStill', first: 'off' },
  estrela: { label: 'freeMotion', on: 'freeTwinkling', off: 'freeStill', first: 'on' },
  forma: { label: 'freeFinish', on: 'freeGlow', off: 'freeSharp', first: 'off' },
} as const;

const SLIDER_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

const TINTED = new Set<Free['kind']>(['texto', 'selo', 'forma', 'estrela']);
const FADING = new Set<Free['kind']>(['texto', 'selo']);

function Choice<Value extends string>({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
}>) {
  return (
    <Segmented<Value> showLabel label={label} value={value} options={options} onChange={onChange} />
  );
}

const optionsOf = <Value extends string>(
  values: readonly Value[],
  label: (value: Value) => string,
) => values.map((value) => ({ value, label: label(value) }));

function FreeText({ locale, element, type, onDone }: Readonly<FreeFieldsProps>) {
  const [rule] = freeForm(element.kind);
  if (!rule || !('text' in element)) return null;
  return (
    <TextInput
      label={t(locale, 'fieldText')}
      value={element.text}
      multiline={rule.multiline}
      hint={(text) =>
        t(locale, 'freeCount', {
          count: Array.from(text.normalize('NFC').trim()).length,
          max: rule.max,
        })
      }
      onDone={onDone}
      onEdit={(text) => {
        type({ text }, 'text');
        return textError(locale, text, rule);
      }}
    />
  );
}

function FreeColor({ locale, site, element, set, type, onDone }: Readonly<FreeFieldsProps>) {
  if (!TINTED.has(element.kind)) return null;
  const color = 'color' in element ? (element.color ?? '') : '';
  return (
    <ColorSwatches
      label={t(locale, 'navNoticeColor')}
      value={color}
      options={[
        {
          value: '',
          label: t(locale, 'freeColorAuto'),
          swatch: 'conic-gradient(var(--marea-ink) 0 50%, var(--marea-surface) 0)',
        },
        { value: site.theme.accent, label: t(locale, 'navNoticeBrand') },
        { value: site.theme.accent2, label: t(locale, 'navNoticeSupport') },
        { value: '#FFFFFF', label: t(locale, 'colorWhite') },
        { value: '#111111', label: t(locale, 'colorBlack') },
      ]}
      pick={{ title: t(locale, 'colorOtherTitle'), label: t(locale, 'colorOtherTitle') }}
      onChange={(value) => {
        set({ color: value || undefined });
      }}
      onFree={(value) => {
        type({ color: value }, 'color');
      }}
      onFreeDone={onDone}
    />
  );
}

function FreeImage(props: Readonly<FreeFieldsProps & { element: FreeOf<'imagem'> }>) {
  const { locale, element, set, type, onDone, upload, announce } = props;
  const [describing, setDescribing] = useState(Boolean(element.image?.alt));
  const [rule] = freeForm('imagem');
  const { image } = element;
  return (
    <>
      <div data-free-upload>
        <ImageUploadField
          locale={locale}
          label={t(locale, image ? 'imageReplace' : 'freeImageChoose')}
          use="free"
          upload={upload}
          announce={announce}
          onUploaded={(key) => {
            set({ image: { key, alt: image?.alt ?? '' } });
            if (!image?.alt) setDescribing(true);
          }}
        />
      </div>
      {image ? (
        <>
          <Switch
            label={t(locale, 'freeDecorative')}
            hint={t(locale, 'freeDecorativeHint')}
            checked={!describing}
            onChange={(decorative) => {
              setDescribing(!decorative);
              if (decorative) set({ image: { ...image, alt: '' } });
            }}
          />
          {describing && rule ? (
            <TextInput
              label={t(locale, 'freeImageAlt')}
              value={image.alt}
              hint={(text) => (text.trim() ? undefined : t(locale, 'freeAltMissing'))}
              onDone={onDone}
              onEdit={(alt) => {
                type({ image: { ...image, alt } }, 'alt');
                return textError(locale, alt, rule);
              }}
            />
          ) : null}
        </>
      ) : null}
      <Choice
        label={t(locale, 'freeCorners')}
        value={element.corners}
        options={optionsOf(FREE_IMAGE_CORNERS, (value) => t(locale, CORNER_KEYS[value]))}
        onChange={(corners) => {
          set({ corners });
        }}
      />
      <Choice
        label={t(locale, 'freeFrame')}
        value={element.frame}
        options={optionsOf(FREE_IMAGE_FRAMES, (value) => t(locale, FRAME_KEYS[value]))}
        onChange={(frame) => {
          set({ frame });
        }}
      />
    </>
  );
}

function FreeLook({ locale, site, element, set }: Readonly<FreeFieldsProps>) {
  switch (element.kind) {
    case 'texto':
      return (
        <>
          <Choice
            label={t(locale, 'buttonSize')}
            value={element.size}
            options={optionsOf(FREE_TEXT_SIZES, (value) => t(locale, TEXT_SIZE_KEYS[value]))}
            onChange={(size) => {
              set({ size });
            }}
          />
          <Choice
            label={t(locale, 'freeFont')}
            value={element.font}
            options={optionsOf(LOGO_FONTS, (value) => t(locale, FONT_KEYS[value]))}
            onChange={(font) => {
              set({ font });
            }}
          />
          <Choice
            label={t(locale, 'freeWeight')}
            value={element.weight}
            options={optionsOf(FREE_TEXT_WEIGHTS, (value) => t(locale, WEIGHT_KEYS[value]))}
            onChange={(weight) => {
              set({ weight });
            }}
          />
        </>
      );
    case 'botao':
      return (
        <>
          <Chips
            label={t(locale, 'navLinkTarget')}
            value={element.targetSectionId}
            options={site.sections
              .filter((section) => !section.hidden || section.id === element.targetSectionId)
              .map((section) => ({ value: section.id, label: section.name }))}
            onChange={(id) => {
              set({ targetSectionId: id });
            }}
          />
          <Choice
            label={t(locale, 'buttonSize')}
            value={element.size}
            options={optionsOf(SIZES, (value) => t(locale, BUTTON_SIZE_KEYS[value]))}
            onChange={(size) => {
              set({ size });
            }}
          />
        </>
      );
    case 'forma':
      return (
        <Choice
          label={t(locale, 'freeShape')}
          value={element.shape}
          options={optionsOf(FREE_SHAPES, (value) => t(locale, SHAPE_KEYS[value]))}
          onChange={(shape) => {
            set({ shape });
          }}
        />
      );
    default:
      return null;
  }
}

function FreeSwitch({ locale, element, set }: Readonly<FreeFieldsProps>) {
  if (element.kind !== 'selo' && element.kind !== 'estrela' && element.kind !== 'forma')
    return null;
  const labels = SWITCHES[element.kind];
  const field = element.kind === 'forma' ? 'glow' : 'spin';
  const on = element.kind === 'forma' ? element.glow : element.spin;
  const options = [
    { value: 'on', label: t(locale, labels.on) },
    { value: 'off', label: t(locale, labels.off) },
  ] as const;
  return (
    <Choice<'on' | 'off'>
      label={t(locale, labels.label)}
      value={on ? 'on' : 'off'}
      options={labels.first === 'on' ? options : options.toReversed()}
      onChange={(value) => {
        set({ [field]: value === 'on' });
      }}
    />
  );
}

function FreeFade({ locale, element, set }: Readonly<FreeFieldsProps>) {
  if (element.kind === 'botao') return null;
  return (
    <div className="grid gap-1.5">
      <Choice
        label={t(locale, 'freeFade')}
        value={String(element.opacity)}
        options={FREE_OPACITIES.map((value) => ({
          value: String(value),
          label: t(locale, OPACITY_KEYS[value]),
        }))}
        onChange={(value) => {
          set({ opacity: Number(value) });
        }}
      />
      {FADING.has(element.kind) ? <Hint>{t(locale, 'freeFadeText')}</Hint> : null}
    </div>
  );
}

function FreeRotate({ locale, element, set, type, onDone, announce }: Readonly<FreeFieldsProps>) {
  const degrees = (value: number) =>
    numberFormat(locale, { style: 'unit', unit: 'degree' }).format(value);
  const turn = (value: number) => {
    const rot = clamp(value, -LIMITS.freeRotation, LIMITS.freeRotation);
    if (rot !== element.rot) set({ rot });
    announce(t(locale, 'freeRotated', { degrees: degrees(rot) }));
  };
  const told = () => {
    announce(t(locale, 'freeRotated', { degrees: degrees(element.rot) }));
  };
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)_88px] items-end gap-2"
      onBlur={onDone}
      onKeyUp={(event) => {
        if (SLIDER_KEYS.has(event.key) && (event.target as Element).matches('[type="range"]')) {
          told();
        }
      }}
    >
      <Slider
        label={t(locale, 'freeRotate')}
        min={-LIMITS.freeRotation}
        max={LIMITS.freeRotation}
        step={1}
        value={element.rot}
        shown={degrees(element.rot)}
        onChange={(rot) => {
          type({ rot }, 'rot');
        }}
        onCommit={() => {
          onDone();
          told();
        }}
      />
      <NumberField
        field={{
          key: 'rot',
          label: t(locale, 'freeRotateDegrees'),
          value: element.rot,
          onCommit: turn,
        }}
        step={1}
      />
    </div>
  );
}

export function FreeFields(props: Readonly<FreeFieldsProps>) {
  const { element } = props;
  return (
    <>
      {element.kind === 'imagem' ? <FreeImage {...props} element={element} /> : null}
      <FreeText {...props} />
      <FreeColor {...props} />
      <FreeLook {...props} />
      <FreeSwitch {...props} />
      <FreeFade {...props} />
      <FreeRotate {...props} />
    </>
  );
}

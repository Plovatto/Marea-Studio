import { STYLE_BLEND_MODES, STYLE_RANGES, type ElementStyle } from '@marea/schema';
import { Select, Switch } from '@marea/ui';
import {
  DEGREES,
  PERCENT,
  PX,
  StyleSlider,
  ActionButton,
  tStyle,
  type StyleEditor,
} from './element-style-controls.tsx';
import {
  FEATURES,
  moveBounds,
  opacityBounds,
  radiusBounds,
  rotationAllowed,
  scaleBounds,
} from './element-style-limits.ts';
import { CORNERS, FILTER_NAMES, FILTERS } from './element-style.ts';

type Corner = (typeof CORNERS)[number];

type Radius = NonNullable<ElementStyle['radius']>;

type Blend = NonNullable<ElementStyle['blend']>;

type Filter = NonNullable<ElementStyle['filter']>;

type Transform = NonNullable<ElementStyle['transform']>;

const CORNER_KEYS = {
  topLeft: 'cornerTopLeft',
  topRight: 'cornerTopRight',
  bottomRight: 'cornerBottomRight',
  bottomLeft: 'cornerBottomLeft',
} as const satisfies Record<Corner, string>;

const BLEND_KEYS = {
  multiply: 'blendMultiply',
  screen: 'blendScreen',
  overlay: 'blendOverlay',
  'soft-light': 'blendSoftLight',
  'hard-light': 'blendHardLight',
  darken: 'blendDarken',
  lighten: 'blendLighten',
  'color-dodge': 'blendColorDodge',
  'color-burn': 'blendColorBurn',
} as const satisfies Record<Blend, string>;

const FILTER_KEYS = {
  blur: 'blur',
  brightness: 'brightness',
  contrast: 'contrast',
  saturate: 'saturate',
  grayscale: 'grayscale',
} as const satisfies Record<keyof Filter, string>;

const NORMAL = 'normal';

const PILL = 'pill';

const cornerValue = (radius: Radius | undefined, corner: Corner, max: number) => {
  const value = radius?.[corner];
  return value === PILL ? max : (value ?? 0);
};

const allCorners = (value: number | typeof PILL): Radius =>
  Object.fromEntries(CORNERS.map((corner) => [corner, value]));

const pilled = (radius: Radius | undefined) => CORNERS.every((corner) => radius?.[corner] === PILL);

export function CornersGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, target, style } = editor;
  const bounds = radiusBounds(target);
  if (!bounds) return null;
  const roundable = FEATURES[target].radius === PILL;
  const round = pilled(style.radius);
  const unset = (missing: boolean) => (missing ? () => tStyle(locale, 'cornerDefault') : undefined);
  return (
    <div className="grid gap-3">
      {roundable ? (
        <Switch
          label={tStyle(locale, 'cornerPill')}
          checked={round}
          onChange={(on) => {
            editor.edit((current) => ({ ...current, radius: on ? allCorners(PILL) : undefined }));
          }}
        />
      ) : null}
      {round ? null : (
        <StyleSlider
          editor={editor}
          label={tStyle(locale, 'cornerAll')}
          path="radius.all"
          value={cornerValue(style.radius, CORNERS[0], bounds.max)}
          bounds={bounds}
          suffix={PX}
          format={unset(CORNERS.every((corner) => style.radius?.[corner] === undefined))}
          write={(current, value) => ({ ...current, radius: allCorners(value) })}
        />
      )}
      {round
        ? null
        : CORNERS.map((corner) => (
            <StyleSlider
              key={corner}
              editor={editor}
              label={tStyle(locale, CORNER_KEYS[corner])}
              path={`radius.${corner}`}
              value={cornerValue(style.radius, corner, bounds.max)}
              bounds={bounds}
              suffix={PX}
              format={unset(style.radius?.[corner] === undefined)}
              write={(current, value) => ({
                ...current,
                radius: { ...current.radius, [corner]: value },
              })}
            />
          ))}
      <ActionButton
        label={tStyle(locale, 'cornersReset')}
        disabled={style.radius === undefined}
        onClick={() => {
          editor.edit((current) => ({ ...current, radius: undefined }));
        }}
      />
    </div>
  );
}

const keepIf = (value: number, normal: number) => (value === normal ? undefined : value);

const patchFilter = (style: ElementStyle, name: keyof Filter, value: number): ElementStyle => ({
  ...style,
  filter: { ...style.filter, [name]: keepIf(value, FILTERS[name]) },
});

const patchTransform = (style: ElementStyle, patch: Partial<Transform>): ElementStyle => ({
  ...style,
  transform: { ...style.transform, ...patch },
});

export function LookGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, target, style, sheet } = editor;
  const full = STYLE_RANGES.opacity.max;
  return (
    <div className="grid gap-3">
      <StyleSlider
        editor={editor}
        label={tStyle(locale, 'opacity')}
        path="opacity"
        value={style.opacity ?? full}
        bounds={opacityBounds(sheet, target)}
        suffix={PERCENT}
        write={(current, value) => ({ ...current, opacity: keepIf(value, full) })}
      />
      {FEATURES[target].image ? (
        <>
          {FILTER_NAMES.map((name) => (
            <StyleSlider
              key={name}
              editor={editor}
              label={tStyle(locale, FILTER_KEYS[name])}
              path={`filter.${name}`}
              value={style.filter?.[name] ?? FILTERS[name]}
              bounds={STYLE_RANGES[name]}
              suffix={name === 'blur' ? PX : PERCENT}
              write={(current, value) => patchFilter(current, name, value)}
            />
          ))}
          <Select<Blend | typeof NORMAL>
            label={tStyle(locale, 'blend')}
            value={style.blend ?? NORMAL}
            options={[
              { value: NORMAL, label: tStyle(locale, 'none') },
              ...STYLE_BLEND_MODES.map((mode) => ({
                value: mode,
                label: tStyle(locale, BLEND_KEYS[mode]),
              })),
            ]}
            onChange={(mode) => {
              editor.edit((current) => ({
                ...current,
                blend: mode === NORMAL ? undefined : mode,
              }));
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function Rotation({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, style } = editor;
  if (!rotationAllowed(style)) {
    return <p className="text-xs text-muted">{tStyle(locale, 'rotateHint')}</p>;
  }
  return (
    <StyleSlider
      editor={editor}
      label={tStyle(locale, 'rotate')}
      path="transform.rotate"
      value={style.transform?.rotate ?? 0}
      bounds={STYLE_RANGES.rotate}
      suffix={DEGREES}
      write={(current, value) => patchTransform(current, { rotate: keepIf(value, 0) })}
    />
  );
}

export function MoveGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, target, style } = editor;
  const kind = FEATURES[target].transform;
  if (kind === 'none') return null;
  const scale = style.transform?.scale ?? 100;
  return (
    <div className="grid gap-3">
      <StyleSlider
        editor={editor}
        label={tStyle(locale, 'scale')}
        path="transform.scale"
        value={scale}
        bounds={scaleBounds(target, style)}
        suffix={PERCENT}
        write={(current, value) => patchTransform(current, { scale: keepIf(value, 100) })}
      />
      {kind === 'image' && style.transform?.rotate !== undefined ? (
        <p className="text-xs text-muted">{tStyle(locale, 'scaleCapHint')}</p>
      ) : null}
      {kind === 'image' ? (
        <Rotation editor={editor} />
      ) : (
        <>
          <StyleSlider
            editor={editor}
            label={tStyle(locale, 'moveX')}
            path="transform.translateX"
            value={style.transform?.translateX ?? 0}
            bounds={STYLE_RANGES.contentTranslate}
            suffix={PX}
            write={(current, value) => patchTransform(current, { translateX: keepIf(value, 0) })}
          />
          <StyleSlider
            editor={editor}
            label={tStyle(locale, 'moveY')}
            path="transform.translateY"
            value={style.transform?.translateY ?? 0}
            bounds={moveBounds(target, style)}
            suffix={PX}
            write={(current, value) => patchTransform(current, { translateY: keepIf(value, 0) })}
          />
        </>
      )}
    </div>
  );
}

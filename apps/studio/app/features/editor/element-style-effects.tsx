import { useRef, type RefObject } from 'react';
import {
  STYLE_BORDER_STYLES,
  STYLE_RANGES,
  type ElementStyle,
  type StyleGlass,
  type StyleShadow,
} from '@marea/schema';
import { Select, Switch } from '@marea/ui';
import {
  CAPTION,
  ColorField,
  PERCENT,
  PX,
  StyleSlider,
  ActionButton,
  tStyle,
  type StyleEditor,
} from './element-style-controls.tsx';
import { fitShadow, reachRoom, shadowBounds } from './element-style-limits.ts';
import { NEW_BORDER, NEW_GLASS, NEW_SHADOW } from './element-style.ts';

type Border = NonNullable<ElementStyle['border']>;

const BORDER_KEYS = {
  solid: 'borderSolid',
  dashed: 'borderDashed',
  dotted: 'borderDotted',
  double: 'borderDouble',
} as const satisfies Record<(typeof STYLE_BORDER_STYLES)[number], string>;

const patchGlass = (style: ElementStyle, patch: Partial<StyleGlass>): ElementStyle =>
  style.glass ? { ...style, glass: { ...style.glass, ...patch } } : style;

const patchBorder = (style: ElementStyle, patch: Partial<Border>): ElementStyle =>
  style.border ? { ...style, border: { ...style.border, ...patch } } : style;

const shadowsOf = (style: ElementStyle) => style.shadows ?? [];

const patchShadow = (
  style: ElementStyle,
  index: number,
  update: (shadow: StyleShadow) => StyleShadow,
): ElementStyle => ({
  ...style,
  shadows: shadowsOf(style).map((shadow, at) => (at === index ? update(shadow) : shadow)),
});

export function GlassGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, style } = editor;
  const { glass } = style;
  const sliders = [
    { key: 'blur', label: 'glassBlur', range: 'glassBlur', suffix: PX },
    { key: 'saturation', label: 'glassSaturation', range: 'glassSaturation', suffix: PERCENT },
    { key: 'opacity', label: 'glassOpacity', range: 'glassOpacity', suffix: PERCENT },
  ] as const;
  return (
    <div className="grid gap-3">
      <Switch
        label={tStyle(locale, 'glassOn')}
        checked={glass !== undefined}
        onChange={(on) => {
          editor.edit((current) => ({ ...current, glass: on ? NEW_GLASS : undefined }));
        }}
      />
      {glass ? (
        <>
          {sliders.map(({ key, label, range, suffix }) => (
            <StyleSlider
              key={key}
              editor={editor}
              label={tStyle(locale, label)}
              path={`glass.${key}`}
              value={glass[key]}
              bounds={STYLE_RANGES[range]}
              suffix={suffix}
              write={(current, value) => patchGlass(current, { [key]: value })}
            />
          ))}
          <ColorField
            editor={editor}
            label={tStyle(locale, 'glassTint')}
            path="glass.tint"
            value={glass.tint}
            write={(current, tint) => patchGlass(current, { tint })}
          />
          <Switch
            label={tStyle(locale, 'glassHighlight')}
            checked={glass.highlight}
            onChange={(highlight) => {
              editor.edit((current) => patchGlass(current, { highlight }));
            }}
          />
        </>
      ) : null}
    </div>
  );
}

export function BorderGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, style } = editor;
  const { border } = style;
  return (
    <div className="grid gap-3">
      <Switch
        label={tStyle(locale, 'borderOn')}
        checked={border !== undefined}
        onChange={(on) => {
          editor.edit((current) => ({ ...current, border: on ? { ...NEW_BORDER } : undefined }));
        }}
      />
      {border ? (
        <>
          <StyleSlider
            editor={editor}
            label={tStyle(locale, 'borderWidth')}
            path="border.width"
            value={border.width}
            bounds={STYLE_RANGES.borderWidth}
            suffix={PX}
            write={(current, width) => patchBorder(current, { width })}
          />
          <Select<Border['style']>
            label={tStyle(locale, 'borderLine')}
            value={border.style}
            options={STYLE_BORDER_STYLES.map((line) => ({
              value: line,
              label: tStyle(locale, BORDER_KEYS[line]),
            }))}
            onChange={(line) => {
              editor.edit((current) => patchBorder(current, { style: line }));
            }}
          />
          <ColorField
            editor={editor}
            label={tStyle(locale, 'borderColor')}
            path="border.color"
            value={border.color}
            translucent
            write={(current, color) => patchBorder(current, { color })}
          />
        </>
      ) : null}
    </div>
  );
}

const SHADOW_SLIDERS = [
  { key: 'x', label: 'shadowX' },
  { key: 'y', label: 'shadowY' },
  { key: 'blur', label: 'blur' },
  { key: 'spread', label: 'shadowSpread' },
] as const;

function ShadowCard({
  editor,
  shadow,
  index,
  addRef,
}: Readonly<{
  editor: StyleEditor;
  shadow: StyleShadow;
  index: number;
  addRef: RefObject<HTMLButtonElement | null>;
}>) {
  const { locale, target, style } = editor;
  const n = index + 1;
  const bounds = shadowBounds(shadow, reachRoom(target, style, shadow.inset));
  return (
    <fieldset className="m-0 grid min-w-0 gap-3 rounded-[12px] border border-line p-3">
      <legend className={CAPTION}>{tStyle(locale, 'shadowN', { n })}</legend>
      {SHADOW_SLIDERS.map(({ key, label }) => (
        <StyleSlider
          key={key}
          editor={editor}
          label={tStyle(locale, label)}
          path={`shadow.${String(index)}.${key}`}
          value={shadow[key]}
          bounds={bounds[key]}
          suffix={PX}
          write={(current, value) =>
            patchShadow(current, index, (entry) => ({ ...entry, [key]: value }))
          }
        />
      ))}
      <ColorField
        editor={editor}
        label={tStyle(locale, 'shadowColor', { n })}
        path={`shadow.${String(index)}.color`}
        value={shadow.color}
        translucent
        write={(current, color) => patchShadow(current, index, (entry) => ({ ...entry, color }))}
      />
      <Switch
        label={tStyle(locale, 'shadowInset')}
        checked={shadow.inset}
        onChange={(inset) => {
          editor.edit((current) =>
            patchShadow(current, index, (entry) =>
              fitShadow({ ...entry, inset }, reachRoom(target, current, inset)),
            ),
          );
        }}
      />
      <ActionButton
        label={tStyle(locale, 'shadowRemove', { n })}
        onClick={() => {
          editor.edit((current) => ({
            ...current,
            shadows: shadowsOf(current).filter((_entry, at) => at !== index),
          }));
          addRef.current?.focus();
        }}
      />
    </fieldset>
  );
}

export function ShadowGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, target } = editor;
  const shadows = shadowsOf(editor.style);
  const add = useRef<HTMLButtonElement>(null);
  const full = shadows.length >= STYLE_RANGES.shadows.max;
  return (
    <div className="grid gap-3">
      {shadows.map((shadow, index) => (
        <ShadowCard
          key={`shadow-${String(index)}`}
          editor={editor}
          shadow={shadow}
          index={index}
          addRef={add}
        />
      ))}
      <ActionButton
        ref={add}
        label={tStyle(locale, 'shadowAdd')}
        disabled={full}
        onClick={() => {
          editor.edit((current) => ({
            ...current,
            shadows: [
              ...shadowsOf(current),
              fitShadow(NEW_SHADOW, reachRoom(target, current, false)),
            ],
          }));
        }}
      />
      {full ? (
        <p className="text-xs text-muted">
          {tStyle(locale, 'limitMax', { max: STYLE_RANGES.shadows.max })}
        </p>
      ) : null}
    </div>
  );
}

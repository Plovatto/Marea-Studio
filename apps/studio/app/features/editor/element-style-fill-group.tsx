import { useRef, type RefObject } from 'react';
import { STYLE_RADIAL_SHAPES, STYLE_RANGES, type Site, type StyleFill } from '@marea/schema';
import { Select } from '@marea/ui';
import {
  CAPTION,
  ColorField,
  DEGREES,
  PERCENT,
  StyleSlider,
  ActionButton,
  tStyle,
  type StyleEditor,
} from './element-style-controls.tsx';
import {
  addStop,
  FILL_KEYS,
  FILL_TYPES,
  fillOfType,
  patchStop,
  removeStop,
  stopBounds,
  stopsIn,
  withAngle,
  withCenter,
  withColor,
  withShape,
  withStops,
  type FillType,
} from './element-style-fill.ts';
import type { ElementStyle } from '@marea/schema';

const SHAPE_KEYS = { circle: 'shapeCircle', ellipse: 'shapeEllipse' } as const;

const FULL_TURN = STYLE_RANGES.angle;

const layersOf = (style: ElementStyle) => style.background ?? [];

const mapLayer = (style: ElementStyle, index: number, update: (fill: StyleFill) => StyleFill) => ({
  ...style,
  background: layersOf(style).map((fill, at) => (at === index ? update(fill) : fill)),
});

interface LayerProps {
  editor: StyleEditor;
  theme: Site['theme'];
  fill: StyleFill;
  index: number;
  addRef: RefObject<HTMLButtonElement | null>;
}

function Stops({ editor, fill, index }: Readonly<Omit<LayerProps, 'theme' | 'addRef'>>) {
  const { locale } = editor;
  const add = useRef<HTMLButtonElement>(null);
  const stops = stopsIn(fill);
  const edit = (update: (stops: ReturnType<typeof stopsIn>) => ReturnType<typeof stopsIn>) => {
    editor.edit((style) =>
      mapLayer(style, index, (entry) => withStops(entry, update(stopsIn(entry)))),
    );
  };
  return (
    <div className="grid gap-3">
      {stops.map((stop, at) => {
        const n = at + 1;
        return (
          <fieldset
            key={`stop-${String(at)}`}
            className="m-0 grid min-w-0 gap-2 rounded-[10px] bg-s2 p-2.5"
          >
            <legend className={CAPTION}>{tStyle(locale, 'stopN', { n })}</legend>
            <ColorField
              editor={editor}
              label={tStyle(locale, 'stopColor', { n })}
              path={`layer.${String(index)}.stop.${String(at)}.color`}
              value={stop.color}
              translucent
              write={(style, color) =>
                mapLayer(style, index, (entry) =>
                  withStops(entry, patchStop(stopsIn(entry), at, { color })),
                )
              }
            />
            <StyleSlider
              editor={editor}
              label={tStyle(locale, 'stopPosition', { n })}
              path={`layer.${String(index)}.stop.${String(at)}.position`}
              value={stop.position}
              bounds={stopBounds(stops, at)}
              suffix={PERCENT}
              write={(style, position) =>
                mapLayer(style, index, (entry) =>
                  withStops(entry, patchStop(stopsIn(entry), at, { position })),
                )
              }
            />
            <ActionButton
              label={tStyle(locale, 'stopRemove', { n })}
              disabled={stops.length <= STYLE_RANGES.stops.min}
              onClick={() => {
                edit((list) => removeStop(list, at));
                add.current?.focus();
              }}
            />
          </fieldset>
        );
      })}
      <ActionButton
        ref={add}
        label={tStyle(locale, 'stopAdd')}
        disabled={stops.length >= STYLE_RANGES.stops.max}
        onClick={() => {
          edit(addStop);
        }}
      />
    </div>
  );
}

function Center({ editor, fill, index }: Readonly<Omit<LayerProps, 'theme' | 'addRef'>>) {
  const { locale } = editor;
  if (fill.type !== 'radial' && fill.type !== 'conic') return null;
  const axes = [
    { axis: 'x', label: 'centerX', value: fill.x },
    { axis: 'y', label: 'centerY', value: fill.y },
  ] as const;
  return axes.map(({ axis, label, value }) => (
    <StyleSlider
      key={axis}
      editor={editor}
      label={tStyle(locale, label)}
      path={`layer.${String(index)}.${axis}`}
      value={value}
      bounds={STYLE_RANGES.position}
      suffix={PERCENT}
      write={(style, next) => mapLayer(style, index, (entry) => withCenter(entry, axis, next))}
    />
  ));
}

function Layer({ editor, theme, fill, index, addRef }: Readonly<LayerProps>) {
  const { locale } = editor;
  const n = index + 1;
  const path = `layer.${String(index)}`;
  return (
    <fieldset className="m-0 grid min-w-0 gap-3 rounded-[12px] border border-line p-3">
      <legend className={CAPTION}>{tStyle(locale, 'layer', { n })}</legend>
      <Select<FillType>
        label={tStyle(locale, 'fillType', { n })}
        value={fill.type}
        options={FILL_TYPES.map((type) => ({
          value: type,
          label: tStyle(locale, FILL_KEYS[type]),
        }))}
        onChange={(type) => {
          editor.edit((style) => mapLayer(style, index, (entry) => fillOfType(type, entry, theme)));
        }}
      />
      {fill.type === 'solid' ? (
        <ColorField
          editor={editor}
          label={tStyle(locale, 'layerColor', { n })}
          path={`${path}.color`}
          value={fill.color}
          translucent
          write={(style, color) => mapLayer(style, index, (entry) => withColor(entry, color))}
        />
      ) : (
        <>
          {fill.type === 'radial' ? (
            <Select<(typeof STYLE_RADIAL_SHAPES)[number]>
              label={tStyle(locale, 'shape')}
              value={fill.shape}
              options={STYLE_RADIAL_SHAPES.map((shape) => ({
                value: shape,
                label: tStyle(locale, SHAPE_KEYS[shape]),
              }))}
              onChange={(shape) => {
                editor.edit((style) => mapLayer(style, index, (entry) => withShape(entry, shape)));
              }}
            />
          ) : (
            <StyleSlider
              editor={editor}
              label={tStyle(locale, 'angle')}
              path={`${path}.angle`}
              value={fill.angle}
              bounds={FULL_TURN}
              suffix={DEGREES}
              write={(style, angle) => mapLayer(style, index, (entry) => withAngle(entry, angle))}
            />
          )}
          <Center editor={editor} fill={fill} index={index} />
          <Stops editor={editor} fill={fill} index={index} />
        </>
      )}
      <ActionButton
        label={tStyle(locale, 'layerRemove', { n })}
        onClick={() => {
          editor.edit((style) => ({
            ...style,
            background: layersOf(style).filter((_entry, at) => at !== index),
          }));
          addRef.current?.focus();
        }}
      />
    </fieldset>
  );
}

export function FillGroup({
  editor,
  theme,
}: Readonly<{ editor: StyleEditor; theme: Site['theme'] }>) {
  const layers = layersOf(editor.style);
  const add = useRef<HTMLButtonElement>(null);
  return (
    <div className="grid gap-3">
      {layers.map((fill, index) => (
        <Layer
          key={`layer-${String(index)}`}
          editor={editor}
          theme={theme}
          fill={fill}
          index={index}
          addRef={add}
        />
      ))}
      <ActionButton
        ref={add}
        label={tStyle(editor.locale, 'layerAdd')}
        disabled={layers.length >= STYLE_RANGES.layers.max}
        onClick={() => {
          editor.edit((style) => ({
            ...style,
            background: [...layersOf(style), fillOfType('solid', layersOf(style).at(-1), theme)],
          }));
        }}
      />
      {layers.length >= STYLE_RANGES.layers.max ? (
        <p className="text-xs text-muted">
          {tStyle(editor.locale, 'limitMax', { max: STYLE_RANGES.layers.max })}
        </p>
      ) : null}
    </div>
  );
}

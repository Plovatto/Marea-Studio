import type { Ref } from 'react';
import { createTranslator, elementStyle, type Locale } from '@marea/i18n';
import type { ElementStyle, SectionStyle, StyleTarget } from '@marea/schema';
import { Slider } from '@marea/ui';
import { colorParts, composeColor } from './element-style-color.ts';
import type { Bounds } from './element-style-limits.ts';
import type { StyleUpdate } from './element-style.ts';
import { ColorBox } from './color-swatches.tsx';

export const tStyle = createTranslator(elementStyle);

export interface StyleEditor {
  locale: Locale;
  target: StyleTarget;
  style: ElementStyle;
  sheet: SectionStyle | undefined;
  edit: (update: StyleUpdate, editing?: string) => void;
  done: () => void;
}

export const CAPTION = 'text-xs font-semibold text-text-2';

const SUB_BUTTON =
  'h-8 rounded-[9px] border border-line bg-surface px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ink aria-disabled:opacity-50';

interface ActionButtonProps {
  label: string;
  disabled?: boolean;
  ref?: Ref<HTMLButtonElement>;
  onClick: () => void;
}

export function ActionButton({
  label,
  disabled = false,
  ref,
  onClick,
}: Readonly<ActionButtonProps>) {
  return (
    <button
      ref={ref}
      type="button"
      aria-disabled={disabled || undefined}
      className={SUB_BUTTON}
      onClick={() => {
        if (!disabled) onClick();
      }}
    >
      {label}
    </button>
  );
}

export const PERCENT = '%';

const editingKey = (editor: StyleEditor, path: string) => `style.${editor.target}.${path}`;

const clampTo = (value: number, bounds: Bounds) =>
  Math.min(bounds.max, Math.max(bounds.min, value));

interface StyleSliderProps {
  editor: StyleEditor;
  label: string;
  path: string;
  value: number;
  bounds: Bounds;
  suffix?: string;
  step?: number;
  format?: ((value: number) => string) | undefined;
  write: (style: ElementStyle, value: number) => ElementStyle;
}

export function StyleSlider({
  editor,
  label,
  path,
  value,
  bounds,
  suffix = '',
  step = 1,
  format,
  write,
}: Readonly<StyleSliderProps>) {
  const shown = clampTo(value, bounds);
  return (
    <Slider
      label={label}
      min={bounds.min}
      max={bounds.max}
      step={step}
      value={shown}
      shown={format?.(shown) ?? `${new Intl.NumberFormat(editor.locale).format(shown)}${suffix}`}
      onChange={(next) => {
        editor.edit((style) => write(style, next), editingKey(editor, path));
      }}
      onCommit={editor.done}
    />
  );
}

interface ColorFieldProps {
  editor: StyleEditor;
  label: string;
  path: string;
  value: string;
  translucent?: boolean;
  write: (style: ElementStyle, value: string) => ElementStyle;
}

export function ColorField({
  editor,
  label,
  path,
  value,
  translucent = false,
  write,
}: Readonly<ColorFieldProps>) {
  const { hex, alpha } = colorParts(value);
  const key = editingKey(editor, path);
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <span aria-hidden="true" className={CAPTION}>
          {label}
        </span>
        <ColorBox
          label={label}
          value={hex}
          onPick={(picked) => {
            editor.edit((style) => write(style, composeColor(picked, alpha)), key);
          }}
          onCommit={editor.done}
        />
      </div>
      {translucent ? (
        <StyleSlider
          editor={editor}
          label={tStyle(editor.locale, 'alphaOf', { name: label })}
          path={`${path}.alpha`}
          value={alpha}
          bounds={{ min: 0, max: 100 }}
          suffix={PERCENT}
          write={(style, next) => write(style, composeColor(hex, next))}
        />
      ) : null}
    </div>
  );
}

export const PX = ' px';

export const DEGREES = '°';

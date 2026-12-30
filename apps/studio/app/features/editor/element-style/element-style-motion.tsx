import { isContinuous, type AnimationPreset } from '@marea/schema';
import { Select } from '@marea/ui';
import { StyleSlider, tStyle, type StyleEditor } from './element-style-controls.tsx';
import { continuousTaken, durationBounds, presetsFor } from './element-style-limits.ts';

const PRESET_KEYS = {
  float: 'animFloat',
  pulse: 'animPulse',
  sway: 'animSway',
  shimmer: 'animShimmer',
  gradient_shift: 'animGradientShift',
  fade_in: 'animFadeIn',
  rise: 'animRise',
  pop: 'animPop',
} as const satisfies Record<AnimationPreset, string>;

const NONE = 'none';

const CONTINUOUS_DEFAULT = 6000;

const ONCE_DEFAULT = 800;

const CONTINUOUS_STEP = 500;

const ONCE_STEP = 50;

const defaultDuration = (preset: AnimationPreset) =>
  isContinuous(preset) ? CONTINUOUS_DEFAULT : ONCE_DEFAULT;

const seconds = (locale: string, millis: number) =>
  new Intl.NumberFormat(locale, { style: 'unit', unit: 'second' }).format(millis / 1000);

export function MotionGroup({ editor }: Readonly<{ editor: StyleEditor }>) {
  const { locale, target, style, sheet } = editor;
  const current = style.animation;
  const options = presetsFor(sheet, target);
  const choose = (preset: AnimationPreset | typeof NONE) => {
    editor.edit((entry) => {
      if (preset === NONE) return { ...entry, animation: undefined };
      const same = current !== undefined && isContinuous(current.preset) === isContinuous(preset);
      return {
        ...entry,
        animation: {
          preset,
          duration: same ? current.duration : defaultDuration(preset),
        },
      };
    });
  };
  return (
    <div className="grid gap-3">
      <Select<AnimationPreset | typeof NONE>
        label={tStyle(locale, 'animation')}
        value={current?.preset ?? NONE}
        options={[
          { value: NONE, label: tStyle(locale, 'none') },
          ...options.map((preset) => ({
            value: preset,
            label: tStyle(locale, PRESET_KEYS[preset]),
          })),
        ]}
        onChange={choose}
      />
      {continuousTaken(sheet, target) ? (
        <p className="text-xs text-muted">{tStyle(locale, 'animTaken')}</p>
      ) : null}
      {current ? (
        <StyleSlider
          editor={editor}
          label={tStyle(locale, 'duration')}
          path="animation.duration"
          value={current.duration}
          bounds={durationBounds(current.preset)}
          step={isContinuous(current.preset) ? CONTINUOUS_STEP : ONCE_STEP}
          format={(millis) => seconds(locale, millis)}
          write={(entry, duration) =>
            entry.animation ? { ...entry, animation: { ...entry.animation, duration } } : entry
          }
        />
      ) : null}
    </div>
  );
}

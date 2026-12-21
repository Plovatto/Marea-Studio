import { luminance, MareLoader, mareSwatch } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { MARE_POINTERS, MARE_RANGES, MARE_STYLES, type Site } from '@marea/schema';
import { ChoiceGrid, Chips, Segmented, Slider, Switch } from '@marea/ui';
import { use, useId, useState } from 'react';
import type { MareEdit } from './background.ts';
import {
  MARE_LOOKS,
  MARE_PRESET_NAMES,
  withBrandColors,
  withPreset,
  type Mare,
} from './mare-presets.ts';

const t = createTranslator(studio);

const PRESET_KEYS = {
  silk: 'mareSilk',
  ocean: 'mareOcean',
  aurora: 'mareAurora',
  dusk: 'mareDusk',
  pearl: 'marePearl',
  pastel: 'marePastel',
  neon: 'mareNeon',
  mint: 'mareMint',
  lava: 'mareLava',
  chrome: 'mareChrome',
  midnight: 'mareMidnight',
  orchid: 'mareOrchid',
  tide: 'mareTide',
  nightfall: 'mareNightfall',
  amber: 'mareAmber',
  dawn: 'mareDawn',
  breeze: 'mareBreeze',
  lagoon: 'mareLagoon',
  glow: 'mareGlow',
} as const satisfies Record<keyof typeof MARE_LOOKS, string>;

const STYLE_KEYS = {
  silk: 'mareStyleSilk',
  mesh: 'mareStyleMesh',
  aurora: 'mareStyleAurora',
  liquid: 'mareStyleLiquid',
  lines: 'mareStyleLines',
  blobs: 'mareStyleBlobs',
  waves: 'mareStyleWaves',
  dunes: 'mareStyleDunes',
  flow: 'mareStyleFlow',
  ribbons: 'mareStyleRibbons',
} as const satisfies Record<(typeof MARE_STYLES)[number], string>;

const SPEEDS = [
  { speed: 0.25, label: 'mareSpeedVerySlow' },
  { speed: 0.6, label: 'mareSpeedSlow' },
  { speed: 1, label: 'mareSpeedNormal' },
  { speed: 1.6, label: 'mareSpeedFast' },
] as const;

const POINTER_KEYS = {
  lens: 'marePointerLens',
  swirl: 'marePointerSwirl',
  ripple: 'marePointerRipple',
  none: 'marePointerNone',
} as const satisfies Record<(typeof MARE_POINTERS)[number], string>;

const SLIDERS = [
  { key: 'scale', label: 'mareScale' },
  { key: 'amplitude', label: 'mareAmplitude' },
  { key: 'warp', label: 'mareWarp' },
  { key: 'sheen', label: 'mareSheen' },
  { key: 'grain', label: 'mareGrain' },
  { key: 'tilt', label: 'mareTilt' },
] as const satisfies readonly { key: keyof typeof MARE_RANGES; label: string }[];

type Tuned = (typeof SLIDERS)[number]['key'];

function tune(mare: Mare, key: Tuned, value: number): Mare {
  const next = { ...mare };
  next[key] = value;
  return next;
}

const SWATCH = { height: 34, borderRadius: 7 };
const DARK_PAGE = 0.4;
const SEED_STEPS = 1001;

const nearestSpeed = (speed: number) =>
  SPEEDS.reduce<number>(
    (best, entry) => (Math.abs(entry.speed - speed) < Math.abs(best - speed) ? entry.speed : best),
    SPEEDS[0].speed,
  );

function randomSeed(current: number) {
  const [value = 0] = crypto.getRandomValues(new Uint16Array(1));
  const step = value % (SEED_STEPS - 1);
  return (step / 100 < current ? step : step + 1) / 100;
}

interface MareFieldsProps {
  locale: Locale;
  theme: Site['theme'];
  mare: Mare;
  edit: MareEdit;
  onDone: () => void;
  flash: (message: string) => void;
  announce: (message: string) => void;
}

export function MareFields({
  locale,
  theme,
  mare,
  edit,
  onDone,
  flash,
  announce,
}: Readonly<MareFieldsProps>) {
  const load = use(MareLoader);
  const [more, setMore] = useState(false);
  const moreId = useId();
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const applyBrand = () => {
    void load()
      .then((engine) => {
        const colors = engine.brandColors(theme.accent);
        const dark = luminance(theme.pageBg) < DARK_PAGE;
        if (!edit((current) => withBrandColors(current, colors, dark))) return;
        flash(t(locale, 'mareBrandDone'));
        announce(t(locale, 'mareBrandDone'));
      })
      .catch(() => {
        announce(t(locale, 'mareBrandFailed'));
      });
  };

  return (
    <>
      <ChoiceGrid<Mare['preset']>
        look="card"
        showLabel
        label={t(locale, 'marePick')}
        value={mare.preset}
        options={MARE_PRESET_NAMES.map((preset) => ({
          value: preset,
          label: t(locale, PRESET_KEYS[preset]),
          preview: (
            <span
              className="block"
              style={{ ...SWATCH, background: mareSwatch(MARE_LOOKS[preset].colors) }}
            />
          ),
        }))}
        onChange={(preset) => {
          if (preset !== 'marca') edit((current) => withPreset(current, preset));
        }}
      />
      <Chips
        wrap
        label={t(locale, 'mareStyle')}
        value={mare.style}
        options={MARE_STYLES.map((style) => ({
          value: style,
          label: t(locale, STYLE_KEYS[style]),
        }))}
        onChange={(value) => {
          const style = MARE_STYLES.find((entry) => entry === value);
          if (style) edit((current) => ({ ...current, style }));
        }}
      />
      <button
        type="button"
        onClick={applyBrand}
        className="h-[38px] rounded-[10px] border border-line bg-surface text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {t(locale, 'mareBrand')}
      </button>
      <Segmented
        showLabel
        label={t(locale, 'mareSpeed')}
        value={String(nearestSpeed(mare.speed))}
        options={SPEEDS.map(({ speed, label }) => ({
          value: String(speed),
          label: t(locale, label),
        }))}
        onChange={(value) => {
          const picked = SPEEDS.find((entry) => String(entry.speed) === value);
          if (picked) edit((current) => ({ ...current, speed: picked.speed }));
        }}
      />
      <Segmented<Mare['pointer']>
        showLabel
        label={t(locale, 'marePointer')}
        value={mare.pointer}
        options={MARE_POINTERS.map((pointer) => ({
          value: pointer,
          label: t(locale, POINTER_KEYS[pointer]),
        }))}
        onChange={(pointer) => {
          edit((current) => ({ ...current, pointer }));
        }}
      />
      <button
        type="button"
        aria-expanded={more}
        aria-controls={more ? moreId : undefined}
        onClick={() => {
          setMore(!more);
        }}
        className="flex items-center justify-between border-0 bg-transparent py-1.5 text-[12.5px] font-semibold text-actx focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {t(locale, 'mareMore')}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
          className={`transition-transform duration-200 ${more ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {more ? (
        <div id={moreId} className="flex flex-col gap-2.5">
          {SLIDERS.map(({ key, label }) => (
            <Slider
              key={key}
              label={t(locale, label)}
              value={mare[key]}
              min={MARE_RANGES[key].min}
              max={MARE_RANGES[key].max}
              step={MARE_RANGES[key].step}
              shown={percent.format(mare[key] / MARE_RANGES[key].max)}
              onChange={(value) => {
                edit((current) => tune(current, key, value), key);
              }}
              onCommit={onDone}
            />
          ))}
          <Switch
            large
            label={t(locale, 'mareSplash')}
            checked={mare.splash}
            onChange={(splash) => {
              edit((current) => ({ ...current, splash }));
            }}
          />
          <Switch
            large
            label={t(locale, 'mareParallax')}
            checked={mare.parallax}
            onChange={(parallax) => {
              edit((current) => ({ ...current, parallax }));
            }}
          />
          <button
            type="button"
            onClick={() => {
              edit((current) => ({ ...current, seed: randomSeed(current.seed) }));
            }}
            className="h-9 rounded-[9px] border border-line bg-surface text-[12.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {t(locale, 'mareReseed')}
          </button>
        </div>
      ) : null}
    </>
  );
}

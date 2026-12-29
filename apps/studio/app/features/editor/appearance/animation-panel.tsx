import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  ANIMATION_COMBOS,
  EASINGS,
  ENTRANCES,
  LIMITS,
  LOOPS,
  ITEM_MOTION,
  PART_HOVERS,
  type Animation,
  type AnimationCombo,
  type AnimationPart,
  type Hover,
  type Site,
} from '@marea/schema';
import { ChoiceGrid, Chips, Segmented, Slider } from '@marea/ui';
import { useId, useState } from 'react';
import type { Section } from '../../../lib/sections.ts';
import {
  animateEverywhere,
  animationAt,
  applyCombo,
  FIRST_DURATION,
  partsOf,
  setPartAnimation,
  SPEEDS,
  speedOf,
  type Speed,
} from './animation.ts';
import { replayAnimations } from './animation-replay.ts';
import { PANEL } from '../nav/index.ts';

const t = createTranslator(studio);

type Change = (operation: (site: Site) => Site, editing?: string) => void;

const PART_KEYS = {
  titulo: 'fieldTitle',
  texto: 'navTabTexts',
  itens: 'animPartItems',
  botoes: 'groupButtons',
  midia: 'animPartMedia',
} as const satisfies Record<AnimationPart, string>;

const ENTRANCE_KEYS = {
  nenhuma: 'entranceNone',
  surgir: 'entranceRise',
  esq: 'entranceLeft',
  dir: 'entranceRight',
  descer: 'entranceDrop',
  desfoque: 'entranceBlur',
  zoomin: 'entranceZoomIn',
  zoomout: 'entranceZoomOut',
  girar: 'entranceSpin',
  virar: 'entranceFlip',
  desdobrar: 'entranceUnfold',
  revelar: 'entranceCurtain',
  elastico: 'entranceElastic',
  balancar: 'entranceSwing',
} as const satisfies Record<Animation['entrance'], string>;

const LOOP_KEYS = {
  nenhuma: 'loopNone',
  flutuar: 'loopFloat',
  pulsar: 'loopPulse',
  balancar: 'entranceSwing',
  brilhar: 'loopGlow',
  girar: 'loopSpin',
  respirar: 'loopBreathe',
} as const satisfies Record<Animation['loop'], string>;

const HOVER_KEYS = {
  nenhum: 'hoverNone',
  elevar: 'hoverLift',
  crescer: 'hoverGrow',
  inclinar: 'hoverTilt',
  brilho: 'loopGlow',
  contorno: 'hoverOutline',
  magnetico: 'hoverMagnet',
} as const satisfies Record<Hover, string>;

const EASING_KEYS = {
  suave: 'easeSmooth',
  elastico: 'easeSpring',
  rapido: 'easeQuick',
  linear: 'easeSteady',
} as const satisfies Record<Animation['easing'], string>;

const SPEED_KEYS = {
  fast: 'speedFast',
  normal: 'speedNormal',
  slow: 'speedSlow',
} as const satisfies Record<Speed, string>;

const COMBO_KEYS = {
  elegante: ['comboElegant', 'comboElegantHint'],
  divertido: ['comboFun', 'comboFunHint'],
  discreto: ['comboSubtle', 'comboSubtleHint'],
  impactante: ['comboBold', 'comboBoldHint'],
  nenhuma: ['entranceNone', 'comboNoneHint'],
} as const satisfies Record<AnimationCombo, readonly [string, string]>;

const SAMPLE_CURVE = 'cubic-bezier(.2,.7,.2,1)';
const GLOW = 'brightness(var(--mb-glow, 1)) saturate(var(--mb-glow-sat, 1))';
const DURATION_MIN = 200;
const LABEL = 'text-xs font-semibold text-text-2';

function Caption({ text }: Readonly<{ text: string }>) {
  return (
    <span aria-hidden="true" className={LABEL}>
      {text}
    </span>
  );
}
const SPRING_CURVE = 'cubic-bezier(.34,1.56,.64,1)';

const entranceSample = (entrance: Animation['entrance']) => {
  if (entrance === 'nenhuma') return undefined;
  const curve = entrance === 'elastico' ? SPRING_CURVE : SAMPLE_CURVE;
  return `mb-in-${entrance} 1.4s ${curve} infinite`;
};

const loopSample = (loop: Animation['loop']) => {
  if (loop === 'nenhuma') return undefined;
  return loop === 'girar'
    ? 'mb-loop-girar 4s linear infinite'
    : `mb-loop-${loop} 1.6s ease-in-out infinite`;
};

function Sample({
  size,
  animation,
}: Readonly<{ size: 'entrance' | 'loop'; animation: string | undefined }>) {
  const stage = size === 'entrance' ? 'h-[34px] overflow-hidden' : 'h-[30px]';
  const dot = size === 'entrance' ? 'size-4' : 'size-3.5';
  return (
    <span className={`grid place-items-center rounded-[7px] bg-s2 ${stage}`}>
      <span
        className={`block rounded bg-action motion-reduce:animate-none! ${dot} ${animation ? '' : 'opacity-50'}`}
        style={animation ? { animation, filter: GLOW } : undefined}
      />
    </span>
  );
}

interface MotionTarget {
  key: string;
  value: string;
  label: string;
  options: readonly { value: string; label: string }[];
  onPick: (value: string) => void;
  current: Animation;
  hovers: readonly Hover[];
  write: (site: Site, value: Animation) => Site;
}

interface MotionPanelProps {
  locale: Locale;
  sectionId: string;
  target: MotionTarget;
  change: Change;
  onDone: () => void;
  flash: (message: string) => void;
  announce: (message: string) => void;
  shared: boolean;
  note?: string | undefined;
  comboNote?: string | undefined;
}

interface AnimationPanelProps extends Omit<MotionPanelProps, 'sectionId' | 'target' | 'shared'> {
  section: Section;
  part: AnimationPart | undefined;
  onPart: (part: AnimationPart) => void;
}

export function AnimationPanel({
  locale,
  section,
  part: wanted,
  onPart,
  ...rest
}: Readonly<AnimationPanelProps>) {
  const parts = partsOf(section);
  const part = wanted && parts.includes(wanted) ? wanted : (parts[0] ?? 'titulo');
  const fixed =
    part === 'titulo' ||
    part === 'texto' ||
    (part === 'itens' && ITEM_MOTION[section.type] !== 'full');
  const target: MotionTarget = {
    key: `${section.id}.animation.${part}`,
    value: part,
    label: t(locale, PART_KEYS[part]),
    options: parts.map((value) => ({ value, label: t(locale, PART_KEYS[value]) })),
    onPick: (value) => {
      const next = parts.find((entry) => entry === value);
      if (next) onPart(next);
    },
    current: animationAt(section, part),
    hovers: fixed ? [] : PART_HOVERS[part],
    write: (site, value) => setPartAnimation(site, section.id, part, value),
  };
  return <MotionPanel locale={locale} sectionId={section.id} target={target} shared {...rest} />;
}

export function MotionPanel({
  locale,
  sectionId,
  target,
  change,
  onDone,
  flash,
  announce,
  shared,
  note,
  comboNote,
}: Readonly<MotionPanelProps>) {
  const [more, setMore] = useState(false);
  const moreId = useId();
  const comboNoteId = useId();
  const { current, hovers, label: partLabel } = target;
  const seconds = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'second',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value / 1000);
  const duration = Math.max(current.duration, DURATION_MIN);
  const millis = (value: number) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: 'millisecond' }).format(value);

  const replay = () => {
    requestAnimationFrame(() => {
      replayAnimations(sectionId);
    });
  };
  const edit = (next: Partial<Animation>, editing?: string) => {
    change(
      (site) => target.write(site, { ...current, ...next }),
      editing ? `${target.key}.${editing}` : undefined,
    );
    replay();
  };

  return (
    <div className={PANEL} onBlur={onDone}>
      <Caption text={t(locale, 'animPartLabel')} />
      <Segmented
        label={t(locale, 'animPartLabel')}
        value={target.value}
        options={target.options}
        onChange={target.onPick}
      />
      <p className="-mt-2 text-xs text-muted">{t(locale, 'animPartHint')}</p>
      <Caption text={t(locale, 'animEntrance', { part: partLabel })} />
      <ChoiceGrid<Animation['entrance']>
        look="entrance"
        label={t(locale, 'animEntrance', { part: partLabel })}
        value={current.entrance}
        options={ENTRANCES.map((entrance) => ({
          value: entrance,
          label: t(locale, ENTRANCE_KEYS[entrance]),
          preview: <Sample size="entrance" animation={entranceSample(entrance)} />,
        }))}
        onChange={(entrance) => {
          edit({
            entrance,
            ...(entrance === 'elastico' ? { easing: 'elastico' } : {}),
            ...(current.duration === 0 ? { duration: FIRST_DURATION } : {}),
          });
        }}
        onReselect={() => {
          edit({ entrance: 'nenhuma' });
        }}
      />
      <Caption text={t(locale, 'animSpeed')} />
      <Segmented<Speed | ''>
        label={t(locale, 'animSpeed')}
        value={speedOf(current.duration) ?? ''}
        options={SPEEDS.map((speed) => ({
          value: speed.id,
          label: t(locale, SPEED_KEYS[speed.id]),
        }))}
        onChange={(id) => {
          const speed = SPEEDS.find((entry) => entry.id === id);
          if (speed) edit({ duration: speed.duration });
        }}
      />
      <Caption text={t(locale, 'animAfter')} />
      <ChoiceGrid<Animation['loop']>
        look="loop"
        label={t(locale, 'animAfter')}
        value={current.loop}
        options={LOOPS.map((loop) => ({
          value: loop,
          label: t(locale, LOOP_KEYS[loop]),
          preview: <Sample size="loop" animation={loopSample(loop)} />,
        }))}
        onChange={(loop) => {
          edit({ loop });
        }}
        onReselect={() => {
          edit({ loop: 'nenhuma' });
        }}
      />
      {hovers.length > 0 ? (
        <>
          <Caption text={t(locale, 'animHover')} />
          <Chips
            wrap
            showLabel={false}
            none="nenhum"
            label={t(locale, 'animHover')}
            value={current.hover}
            options={hovers.map((hover) => ({ value: hover, label: t(locale, HOVER_KEYS[hover]) }))}
            onChange={(value) => {
              const hover = hovers.find((entry) => entry === value) ?? 'nenhum';
              edit({ hover });
            }}
          />
        </>
      ) : null}
      <div className="grid gap-4">
        <button
          type="button"
          aria-expanded={more}
          aria-controls={more ? moreId : undefined}
          onClick={() => {
            setMore(!more);
          }}
          className="flex items-center justify-between border-0 bg-transparent py-1.5 text-[12.5px] font-semibold text-actx"
        >
          {t(locale, 'animMore')}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
            className={`transition-transform duration-[250ms] ${more ? 'rotate-180' : ''}`}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {more ? (
          <div id={moreId} className="grid gap-4">
            <Caption text={t(locale, 'animEasing')} />
            <Segmented<Animation['easing']>
              label={t(locale, 'animEasing')}
              value={current.easing}
              options={EASINGS.map((easing) => ({
                value: easing,
                label: t(locale, EASING_KEYS[easing]),
              }))}
              onChange={(easing) => {
                edit({ easing });
              }}
            />
            {current.entrance === 'nenhuma' ? null : (
              <Slider
                label={t(locale, 'animDuration')}
                min={DURATION_MIN}
                max={LIMITS.animationDuration}
                step={50}
                value={duration}
                shown={seconds(duration, 1)}
                onChange={(value) => {
                  edit({ duration: value }, 'duration');
                }}
                onCommit={onDone}
              />
            )}
            <Slider
              label={t(locale, 'animDelay')}
              min={0}
              max={LIMITS.animationDelay}
              step={50}
              value={current.delay}
              shown={seconds(current.delay, 2)}
              onChange={(delay) => {
                edit({ delay }, 'delay');
              }}
              onCommit={onDone}
            />
            {current.stagger === undefined ? null : (
              <Slider
                label={t(locale, 'animStagger')}
                min={0}
                max={LIMITS.animationStagger}
                step={10}
                value={current.stagger}
                shown={millis(current.stagger)}
                onChange={(stagger) => {
                  edit({ stagger }, 'stagger');
                }}
                onCommit={onDone}
              />
            )}
          </div>
        ) : null}
      </div>
      <Caption text={t(locale, 'animCombos')} />
      <fieldset aria-describedby={comboNote ? comboNoteId : undefined}>
        <legend className="sr-only">{t(locale, 'animCombos')}</legend>
        {comboNote ? (
          <p id={comboNoteId} className="mb-1.5 text-xs leading-normal text-muted">
            {comboNote}
          </p>
        ) : null}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-1.5">
          {ANIMATION_COMBOS.map((combo) => {
            const [name, hint] = COMBO_KEYS[combo];
            return (
              <button
                key={combo}
                type="button"
                onClick={() => {
                  change((site) => applyCombo(site, sectionId, combo));
                  replay();
                }}
                className="flex w-full min-w-0 flex-col items-start gap-[3px] rounded-xl border-[1.5px] border-line bg-surface p-2.5 text-left text-[11.5px] font-medium text-text-2 focus-visible:outline-2 focus-visible:outline-ink"
              >
                <span className="text-[12.5px] font-semibold">{t(locale, name)}</span>
                <span className="text-[11px] leading-[1.35] text-muted">{t(locale, hint)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={replay}
          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] border-0 bg-action text-[13px] font-semibold text-on-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 5v14l12-7L7 5Z" />
          </svg>
          {t(locale, 'animReplay')}
        </button>
        {shared ? (
          <button
            type="button"
            onClick={() => {
              change((site) => animateEverywhere(site, sectionId));
              const message = t(locale, 'animUsedAll');
              flash(message);
              announce(message);
            }}
            className="h-10 flex-1 rounded-[10px] border border-line bg-surface text-[12.5px] font-medium hover:bg-s3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {t(locale, 'animUseAll')}
          </button>
        ) : null}
      </div>
      {note ? <p className="text-xs leading-normal text-muted">{note}</p> : null}
    </div>
  );
}

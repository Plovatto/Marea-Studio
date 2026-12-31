import { createTranslator, studio, type Locale } from '@marea/i18n';
import {
  ENTRANCES,
  LOOPS,
  ITEM_MOTION,
  PART_HOVERS,
  type Animation,
  type AnimationPart,
  type Hover,
  type Site,
} from '@marea/schema';
import { ChoiceGrid, Chips, Segmented } from '@marea/ui';
import type { Section } from '../../../lib/sections.ts';
import {
  animateEverywhere,
  animationAt,
  FIRST_DURATION,
  partsOf,
  setPartAnimation,
  SPEEDS,
  speedOf,
  type Speed,
} from './animation.ts';
import { replayAnimations } from './animation-replay.ts';
import { Caption, ComboPicker, MoreSettings } from './motion-settings.tsx';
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

const SPEED_KEYS = {
  fast: 'speedFast',
  normal: 'speedNormal',
  slow: 'speedSlow',
} as const satisfies Record<Speed, string>;

const SAMPLE_CURVE = 'cubic-bezier(.2,.7,.2,1)';
const GLOW = 'brightness(var(--mb-glow, 1)) saturate(var(--mb-glow-sat, 1))';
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
  const { current, hovers, label: partLabel } = target;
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
      <MoreSettings locale={locale} current={current} edit={edit} onDone={onDone} />
      <ComboPicker
        locale={locale}
        sectionId={sectionId}
        note={comboNote}
        change={change}
        replay={replay}
      />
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

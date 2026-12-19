import type { Animation, AnimationPart, HoverPart, SectionAnimation, Site } from '@marea/schema';
import type { Variables } from './theme.ts';
import type { Section } from './types.ts';

const EASING_CURVES = {
  suave: 'cubic-bezier(.2,.7,.2,1)',
  elastico: 'cubic-bezier(.34,1.56,.64,1)',
  rapido: 'cubic-bezier(.4,0,.2,1)',
  linear: 'linear',
} as const satisfies Record<Animation['easing'], string>;

const LEAD_DELAY = 120;
const SPIN_SECONDS = 14;
const LOOP_SECONDS = 3.6;

const energyFactor = (energy: Site['theme']['energy']) => 1.45 - (energy / 100) * 0.9;

interface Track {
  run: string;
  wait: number;
  loop: number;
}

function track(animation: Animation | undefined, factor: number, extra: number): Track | null {
  if (!animation || (animation.entrance === 'nenhuma' && animation.loop === 'nenhuma')) {
    return null;
  }
  const enters = animation.entrance !== 'nenhuma';
  const spins = animation.loop === 'girar';
  const duration = Math.round(animation.duration * factor);
  const seconds = (spins ? SPIN_SECONDS : LOOP_SECONDS) * (0.6 + factor * 0.4);
  const entrance = enters ? `mb-in-${animation.entrance}` : 'none';
  const loop = animation.loop === 'nenhuma' ? 'none' : `mb-loop-${animation.loop}`;
  const wait = animation.delay + extra;
  return {
    run: `${entrance} ${String(duration)}ms ${EASING_CURVES[animation.easing]} backwards, ${loop} ${seconds.toFixed(3)}s ${spins ? 'linear' : 'ease-in-out'} infinite`,
    wait,
    loop: wait + (enters ? duration : 0),
  };
}

const PARTS = [
  'titulo',
  'texto',
  'itens',
  'botoes',
  'midia',
] as const satisfies readonly AnimationPart[];

const HOVER_PARTS = ['itens', 'botoes', 'midia'] as const satisfies readonly HoverPart[];

export type HoverAttributes = Partial<Record<`data-hover-${HoverPart}` | 'data-glow', string>>;

interface SectionMotion {
  style: Variables;
  hovers: HoverAttributes;
  moving: boolean;
}

export function sectionMotion(section: Section, energy: Site['theme']['energy']): SectionMotion {
  const animation: SectionAnimation = section.animation;
  const factor = energyFactor(energy);
  const style: Variables = {};
  let moving = false;
  const put = (name: string, value: Animation | undefined, extra: number) => {
    const result = track(value, factor, extra);
    if (!result) return;
    moving = true;
    style[`--mb-an-${name}`] = result.run;
    style[`--mb-an-${name}-wait`] = `${String(result.wait)}ms`;
    style[`--mb-an-${name}-loop`] = `${String(result.loop)}ms`;
  };
  for (const part of PARTS) put(part, animation[part], 0);
  put('lead', animation.texto, section.type === 'hero' ? LEAD_DELAY : 0);
  if (animation.itens?.stagger !== undefined) {
    style['--mb-an-step'] = `${String(animation.itens.stagger)}ms`;
  }
  const hovers: HoverAttributes = {};
  for (const part of HOVER_PARTS) {
    const hover = animation[part]?.hover;
    if (hover && hover !== 'nenhum') hovers[`data-hover-${part}`] = hover;
  }
  if (section.type === 'tilt_cards') hovers['data-hover-itens'] = 'inclinar';
  const glowing = PARTS.filter((part) => animation[part]?.loop === 'brilhar');
  if (glowing.length > 0) hovers['data-glow'] = glowing.join(' ');
  if (section.free.some((element) => track(element.animation, factor, 0) !== null)) moving = true;
  return { style, hovers, moving };
}

export function elementMotion(animation: Animation | undefined, energy: Site['theme']['energy']) {
  const result = track(animation, energyFactor(energy), 0);
  if (!result) return undefined;
  const style: Variables = {
    '--mb-run': result.run,
    '--mb-wait': `${String(result.wait)}ms`,
    '--mb-hold': `${String(result.loop)}ms`,
  };
  return style;
}
